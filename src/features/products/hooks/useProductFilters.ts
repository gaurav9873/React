import { useCallback, useEffect, useMemo, useRef, useState, useTransition } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useDebounce } from '@/hooks';
import type { ProductQuery, ProductSort } from '@/types/api';
import { canonicalizeQuery } from '../api/productApi';

/**
 * ============================================================================
 * THE URL IS THE STATE.
 * ============================================================================
 *
 * Every piece of catalogue state — search text, category, price band, rating floor,
 * in-stock toggle, sort, page — lives in the query string. There is no
 * `useState<Filters>` here, and that is the entire point.
 *
 * WHY (this is the answer worth being able to give cold):
 *
 * 1. SHAREABILITY. `/catalog?q=lamp&category=lighting&sort=price_asc` is the state. A user
 *    can paste it into Slack, bookmark it, or send it to support, and the recipient sees
 *    exactly what they saw. With useState, the link is `/catalog` and the state is gone.
 *
 * 2. BACK/FORWARD ACTUALLY WORK. Filtering is a navigation in the user's mental model —
 *    they expect Back to undo the last filter. With URL state that is free: the browser's
 *    history stack IS the undo stack. With useState, Back leaves the catalogue entirely,
 *    which is the single most-complained-about bug in filter UIs.
 *
 * 3. REFRESH / RESTORE SURVIVES. F5, or a mobile browser evicting the tab and restoring
 *    it, replays the URL and the state comes back. useState does not survive a reload.
 *
 * 4. ONE SOURCE OF TRUTH — the real engineering argument. The URL has to be updated
 *    anyway (see 1-3). If component state ALSO exists, you now own two copies of the same
 *    truth and have to keep them in sync, which is where the `useEffect(() => setFilters(
 *    parseUrl(search)), [search])` anti-pattern is born: an extra render on every change,
 *    a frame of stale UI, and an infinite-loop bug the first time someone also writes the
 *    reverse effect. Deriving state from the URL during render deletes the entire class of
 *    problem. The URL is the store; this hook is its typed selector + action creators.
 *
 * The cost is real and worth naming: the URL is a stringly-typed, untrusted store. Anyone
 * can hand-edit `?minRating=banana`. So every read goes through a parser that validates
 * and falls back — never `Number(param)` straight into the query.
 */

const SORTS: readonly ProductSort[] = [
  'newest',
  'price_asc',
  'price_desc',
  'rating_desc',
  'title_asc',
];

const SEARCH_DEBOUNCE_MS = 300;

export type FilterKey = keyof ProductQuery;

export interface ActiveFilter {
  key: FilterKey;
  label: string;
}

/* ------------------------------------------------------------------ */
/* Parsers — the URL is untrusted input                                */
/* ------------------------------------------------------------------ */

function parseNumber(raw: string | null, min: number, max: number): number | undefined {
  if (raw == null || raw.trim() === '') return undefined;
  const value = Number(raw);
  if (!Number.isFinite(value) || value < min || value > max) return undefined;
  return value;
}

function parseSort(raw: string | null): ProductSort | undefined {
  return SORTS.includes(raw as ProductSort) ? (raw as ProductSort) : undefined;
}

/* ------------------------------------------------------------------ */
/* Hook                                                                */
/* ------------------------------------------------------------------ */

export function useProductFilters() {
  const [searchParams, setSearchParams] = useSearchParams();

  /**
   * `useTransition` marks the filter write as NON-URGENT.
   *
   * What it actually does: React renders the transition update at a lower priority and is
   * allowed to INTERRUPT and re-start it if something urgent (a keystroke) arrives
   * mid-render. Re-rendering a 60-card grid is on the order of tens of milliseconds; do it
   * synchronously on every keystroke and the input visibly lags. Inside a transition,
   * React yields to the input and re-schedules the grid.
   *
   * What it emphatically DOES NOT do: make the request faster, deduplicate it, or delay
   * it. It is a RENDERING scheduling primitive. If your grid is slow because the API is
   * slow, `startTransition` buys you exactly nothing — reach for it only when the *render*
   * is the bottleneck.
   *
   * vs `useDeferredValue`: same scheduler, opposite ergonomics. `startTransition` wraps the
   * *setter* — you use it when you own the update. `useDeferredValue` wraps the *value* —
   * you use it when the value arrives as a prop and you cannot reach the setter. Here we
   * own the setter, so `useTransition` is the right tool, and it gives us `isPending` for
   * free.
   */
  const [isPending, startTransition] = useTransition();

  /* ---------------- derived state (computed during render) ---------- */

  // NOTE — this is the exact spot where people reach for useEffect:
  //   const [filters, setFilters] = useState({});
  //   useEffect(() => setFilters(parse(searchParams)), [searchParams]);
  // Do not. It is derived state: it is a pure function of `searchParams`, which we already
  // have during render. The effect version renders once with the OLD filters, commits,
  // fires, sets state, and renders again — a wasted render plus a visible frame of stale
  // data, all to compute something you could have computed on the line below. Derived
  // values get COMPUTED DURING RENDER; only genuine side effects (see the URL write below)
  // belong in an effect.
  const query = useMemo<ProductQuery>(
    () =>
      canonicalizeQuery({
        q: searchParams.get('q') ?? undefined,
        category: searchParams.get('category') ?? undefined,
        minPrice: parseNumber(searchParams.get('minPrice'), 0, 10_000_000),
        maxPrice: parseNumber(searchParams.get('maxPrice'), 0, 10_000_000),
        minRating: parseNumber(searchParams.get('minRating'), 0, 5),
        inStock: searchParams.get('inStock') === 'true',
        sort: parseSort(searchParams.get('sort')),
        page: parseNumber(searchParams.get('page'), 1, 10_000),
      }),
    [searchParams],
  );

  /* ---------------- the one imperative write ------------------------ */

  /**
   * Every setter funnels through here so the page-reset rule cannot be forgotten.
   *
   * THE PAGE-RESET BUG: you are on page 7 of 9. You tick a filter that narrows the result
   * set to 2 pages. The URL still says `page=7`, the server dutifully returns an empty
   * slice, and the user sees "No products found" for a filter that matches 20 items. Every
   * filter mutation MUST reset `page` to 1. The only exception is the pager itself, which
   * passes `resetPage: false`.
   */
  const update = useCallback(
    (
      mutate: (params: URLSearchParams) => void,
      options: { resetPage?: boolean; replace?: boolean } = {},
    ) => {
      const { resetPage = true, replace = false } = options;

      startTransition(() => {
        setSearchParams(
          (prev) => {
            // Mutate a COPY. `prev` is the live params object; mutating it in place is a
            // React-Router footgun that produces updates the router does not see.
            const next = new URLSearchParams(prev);
            mutate(next);
            if (resetPage) next.delete('page');
            return next;
          },
          // `replace` for the debounced search write: pushing a history entry per typed
          // character would mean 20 presses of Back to escape one search. Explicit user
          // actions (ticking a category, changing page) DO deserve a history entry.
          { replace },
        );
      });
    },
    [setSearchParams],
  );

  /** Sets a param, or removes it when the value is empty/default — keeps the URL canonical. */
  const setParam = useCallback(
    (params: URLSearchParams, key: FilterKey, value: string | number | boolean | null) => {
      if (value === null || value === '' || value === false) {
        params.delete(key);
        return;
      }
      params.set(key, String(value));
    },
    [],
  );

  /* ---------------- search text: local input + debounced URL write --- */

  const urlQ = query.q ?? '';

  /**
   * The ONE piece of local state, and it earns its place.
   *
   * The input must feel instant — a controlled input whose value only updates after a
   * 300 ms debounce would drop characters and move the caret. So the raw keystrokes live
   * here, and only the SETTLED value is written to the URL.
   *
   * WHY DEBOUNCE THE URL WRITE AND NOT THE FETCH? Because the URL write is what has the
   * expensive downstream consequences, and debouncing at the source means every consumer
   * of the URL gets the benefit for free:
   *   - one history/URL mutation instead of one per character,
   *   - one React Query key instead of one per character (each of which would otherwise be
   *     a real cache entry, a real request, and a real gc'd object),
   *   - one grid re-render instead of one per character.
   * Debouncing inside the fetch layer only fixes the network. The URL would still churn,
   * the key would still churn, and the grid would still re-render on every keystroke. Fix
   * it at the highest layer where the problem exists — here, that is the write.
   *
   * DEBOUNCE vs THROTTLE (they are not interchangeable):
   *   - DEBOUNCE fires once, after the input goes QUIET for N ms. It gives you the FINAL
   *     value and nothing in between. Correct for search-as-you-type, autosave, and resize
   *     -> re-layout: intermediate values are worthless, you only want the settled one.
   *   - THROTTLE fires at most once per N ms DURING a continuous stream. It gives you a
   *     steady sample of the intermediate values. Correct for scroll position, mousemove,
   *     drag, and a live progress readout: the intermediate values ARE the point, you just
   *     cannot afford all of them.
   * Rule of thumb: "only the last one matters" -> debounce. "I need a regular sample, and
   * it must not stall while the user keeps going" -> throttle. Debouncing a scroll handler
   * means nothing renders until the user STOPS scrolling; throttling a search box means you
   * fire a request for "l", "la", "lam" as well as "lamp".
   */
  const [qInput, setQInput] = useState(urlQ);
  const debouncedQ = useDebounce(qInput, SEARCH_DEBOUNCE_MS);

  // Compared inside the effect via a ref instead of listed as a dep. If `urlQ` were a dep,
  // an EXTERNAL url change (Back button, "clear all") would re-run the effect with the
  // still-stale `debouncedQ` and immediately write the old search term back — the classic
  // two-way-sync fight.
  const urlQRef = useRef(urlQ);
  urlQRef.current = urlQ;

  // A genuine side effect: pushing local state OUT to an external system (the History
  // API). That is what effects are for. Contrast with `query` above, which is derived and
  // therefore computed during render.
  useEffect(() => {
    if (debouncedQ === urlQRef.current) return;
    update((params) => setParam(params, 'q', debouncedQ.trim()), { replace: true });
  }, [debouncedQ, update, setParam]);

  /**
   * The reverse direction: the URL changed from somewhere that is not this input — Back,
   * a removed filter chip, "clear all", a pasted link. Adjust the input during RENDER
   * (React's documented "derive state from props" escape hatch) rather than in an effect:
   * React re-runs this component immediately with the corrected state without ever painting
   * the stale frame, so there is no flash of the old search term.
   */
  const [lastSyncedQ, setLastSyncedQ] = useState(urlQ);
  if (urlQ !== lastSyncedQ) {
    setLastSyncedQ(urlQ);
    setQInput(urlQ);
  }

  /* ---------------- typed setters ----------------------------------- */

  const setCategory = useCallback(
    (slug: string | null) => update((p) => setParam(p, 'category', slug)),
    [update, setParam],
  );

  const setPriceRange = useCallback(
    (min: number | null, max: number | null) =>
      update((p) => {
        setParam(p, 'minPrice', min);
        setParam(p, 'maxPrice', max);
      }),
    [update, setParam],
  );

  const setMinRating = useCallback(
    (rating: number | null) =>
      // 0 is "no filter", not "rated at least 0 stars" — normalise it away so the URL never
      // grows a `minRating=0` that means nothing.
      update((p) => setParam(p, 'minRating', rating && rating > 0 ? rating : null)),
    [update, setParam],
  );

  const setInStock = useCallback(
    (inStock: boolean) => update((p) => setParam(p, 'inStock', inStock)),
    [update, setParam],
  );

  const setSort = useCallback(
    (sort: ProductSort) =>
      update((p) => setParam(p, 'sort', sort === 'newest' ? null : sort)),
    [update, setParam],
  );

  // The one setter that must NOT reset the page — it IS the page.
  const setPage = useCallback(
    (page: number) =>
      update((p) => setParam(p, 'page', page <= 1 ? null : page), { resetPage: false }),
    [update, setParam],
  );

  const clearAll = useCallback(() => {
    setQInput('');
    // Delete only the keys we own, rather than replacing the whole query string with an
    // empty one. The URL is shared with the rest of the app — a `?ref=` campaign tag or a
    // debug flag lives there too, and "clear filters" has no business nuking it.
    // (`sort` survives too: it is a view preference, not a filter.)
    update((p) => {
      for (const key of ['q', 'category', 'minPrice', 'maxPrice', 'minRating', 'inStock']) {
        p.delete(key);
      }
    });
  }, [update]);

  const removeFilter = useCallback(
    (key: FilterKey) => {
      if (key === 'q') setQInput('');
      update((p) => {
        p.delete(key);
        // Price is presented to the user as ONE chip ("₹500 - ₹2,000"), so removing it has
        // to clear both halves or you leave a dangling half-filter the user cannot see.
        if (key === 'minPrice' || key === 'maxPrice') {
          p.delete('minPrice');
          p.delete('maxPrice');
        }
      });
    },
    [update],
  );

  /* ---------------- derived: active-filter chips --------------------- */

  const activeFilters = useMemo<ActiveFilter[]>(() => {
    const chips: ActiveFilter[] = [];
    if (query.q) chips.push({ key: 'q', label: `“${query.q}”` });
    if (query.category) chips.push({ key: 'category', label: query.category });
    if (query.minPrice != null || query.maxPrice != null) {
      const min = query.minPrice ?? 0;
      const max = query.maxPrice;
      chips.push({
        key: 'minPrice',
        label: max != null ? `₹${min} – ₹${max}` : `Over ₹${min}`,
      });
    }
    if (query.minRating != null) {
      chips.push({ key: 'minRating', label: `${query.minRating}★ & up` });
    }
    if (query.inStock) chips.push({ key: 'inStock', label: 'In stock only' });
    return chips;
  }, [query]);

  return {
    /** Canonical query — feed straight to `useProducts` / `useInfiniteProducts`. */
    query,
    /** Raw, un-debounced search text. The SearchBar is controlled by THIS, not by the URL. */
    qInput,
    setQInput,
    /** True while the typed text has not yet landed in the URL — drives the input's spinner. */
    isSearchSettling: qInput !== debouncedQ,
    /** True while React is rendering the low-priority grid update. */
    isPending,
    setCategory,
    setPriceRange,
    setMinRating,
    setInStock,
    setSort,
    setPage,
    clearAll,
    removeFilter,
    activeFilters,
    hasActiveFilters: activeFilters.length > 0,
  } as const;
}

export type ProductFiltersApi = ReturnType<typeof useProductFilters>;
