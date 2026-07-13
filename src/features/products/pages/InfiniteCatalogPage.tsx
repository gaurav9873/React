import { useEffect, useMemo, useRef } from 'react';
import { Alert, Button, ProductCardSkeleton, Spinner } from '@/components/ui';
import { useIntersectionObserver } from '@/hooks';
import { cn } from '@/lib/cn';
import { ProductCard } from '../components/ProductCard';
import { SearchBar } from '../components/SearchBar';
import { SortSelect } from '../components/SortSelect';
import { useAddToCart } from '../hooks/useAddToCart';
import { useInfiniteProducts } from '../hooks/useInfiniteProducts';
import { useProductFilters } from '../hooks/useProductFilters';

/**
 * The same catalogue, accumulated by scroll instead of paged.
 *
 * It shares `useProductFilters` verbatim with `CatalogPage` — the URL state is identical,
 * only the read hook and the "get more" affordance differ. That is the payoff of keeping
 * the filter state in a hook and out of the page.
 */
export function InfiniteCatalogPage() {
  const filters = useProductFilters();
  const {
    data,
    isPending,
    isError,
    error,
    fetchNextPage,
    hasNextPage,
    isFetchingNextPage,
    refetch,
  } = useInfiniteProducts(filters.query);
  const { addToCart, cartQuantities } = useAddToCart();

  /**
   * Flattening `pages` -> one array is DERIVED STATE, and this is exactly the line where
   * people reach for the anti-pattern:
   *
   *     const [allProducts, setAllProducts] = useState<Product[]>([]);
   *     useEffect(() => {
   *       setAllProducts(data?.pages.flatMap(p => p.items) ?? []);
   *     }, [data]);
   *
   * Do not. It is wrong three ways. (a) It renders once with the OLD list, commits, fires
   * the effect, sets state, and renders AGAIN — double work on every page load, and a
   * guaranteed frame where the new items exist in `data` but not on screen. (b) It creates
   * a second, lagging copy of a truth that already lives in the React Query cache, and the
   * two WILL drift the first time something invalidates the query. (c) It quietly becomes
   * the "why do my items duplicate on refetch?" bug when someone "fixes" it by appending
   * instead of replacing.
   *
   * The list is a pure function of `data`. Compute it during render. `useMemo` here is a
   * performance detail (skip the flatMap when only the cart changed), not correctness — and
   * the correctness is what matters.
   */
  const products = useMemo(
    () => data?.pages.flatMap((page) => page.items) ?? [],
    [data],
  );
  const total = data?.pages[0]?.meta.total ?? 0;

  /* ---------------- the sentinel ------------------------------------- */

  const sentinelRef = useRef<HTMLDivElement>(null);
  /**
   * WHY IntersectionObserver AND NOT A SCROLL LISTENER.
   *
   * The scroll-listener version of this looks like:
   *
   *     window.addEventListener('scroll', () => {
   *       const rect = sentinel.getBoundingClientRect();
   *       if (rect.top < window.innerHeight) fetchNextPage();
   *     });
   *
   * and it is bad in three specific, nameable ways:
   *
   * 1. IT RUNS ON THE MAIN THREAD, ON EVERY SCROLL TICK. Scroll events fire at (or faster
   *    than) frame rate. Every one of them now has to wait for your JS callback before the
   *    browser can paint the next frame. Miss the 16ms budget and the scroll visibly janks —
   *    on the one interaction where jank is most obvious.
   * 2. getBoundingClientRect() FORCES A SYNCHRONOUS LAYOUT. Reading it flushes any pending
   *    style/layout invalidation so the browser can hand you an accurate number. Do that
   *    inside a scroll handler, on a page that is simultaneously appending DOM nodes, and
   *    you get layout thrash: the browser re-lays-out the entire document, dozens of times
   *    a second, to answer a question about one 1px div.
   * 3. IntersectionObserver does none of that. Visibility is computed OFF the main thread by
   *    the compositor and delivered as an async callback only when the intersection state
   *    actually CHANGES — a handful of callbacks over an entire scroll, not hundreds. It
   *    also handles the cases the naive version silently gets wrong: scrollable ancestors,
   *    iframes, `display:none`, and elements that become visible without any scroll at all
   *    (a filter that shortens the list until the sentinel is on screen).
   *
   * `rootMargin: '400px'` starts the fetch 400px BEFORE the sentinel is visible, so the next
   * page is usually already in the cache by the time the user gets there. Prefetch, not
   * fetch-on-arrival — that is the difference between "infinite" and "stutter, wait, more".
   */
  const entry = useIntersectionObserver(sentinelRef, { rootMargin: '400px' });
  const isSentinelVisible = entry?.isIntersecting ?? false;

  useEffect(() => {
    // All three guards matter. Without `hasNextPage` we fetch past the end; without
    // `isFetchingNextPage` a sentinel that stays visible (because the new page did not push
    // it off screen) fires a second fetch before the first lands — the classic "it loaded
    // pages 2, 3 and 4 at once" bug.
    if (isSentinelVisible && hasNextPage && !isFetchingNextPage) {
      void fetchNextPage();
    }
  }, [isSentinelVisible, hasNextPage, isFetchingNextPage, fetchNextPage]);

  return (
    <div className="mx-auto w-full max-w-[1600px] px-4 py-6 lg:px-8">
      <header className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-end">
        <div className="flex-1">
          <h1 className="mb-3 text-2xl font-bold text-neutral-900 dark:text-neutral-50">
            Browse everything
          </h1>
          <SearchBar
            value={filters.qInput}
            onChange={filters.setQInput}
            isBusy={filters.isSearchSettling}
          />
        </div>
        <SortSelect value={filters.query.sort ?? 'newest'} onChange={filters.setSort} />
      </header>

      <p
        role="status"
        aria-live="polite"
        className="mb-4 text-sm text-neutral-600 dark:text-neutral-400"
      >
        {isPending
          ? 'Loading products…'
          : `Showing ${products.length} of ${total} products`}
      </p>

      {isError && (
        <Alert variant="error" title="We couldn’t load these products">
          <p className="mb-3">{error?.message}</p>
          <Button variant="outline" size="sm" onClick={() => void refetch()}>
            Try again
          </Button>
        </Alert>
      )}

      <div
        className={cn(
          'grid grid-cols-2 gap-4 md:grid-cols-3 xl:grid-cols-4 2xl:grid-cols-5',
          filters.isPending && 'opacity-70 transition-opacity',
        )}
      >
        {isPending
          ? Array.from({ length: 12 }, (_, i) => <ProductCardSkeleton key={i} />)
          : products.map((product) => (
              <ProductCard
                key={product.id}
                product={product}
                onAddToCart={addToCart}
                quantityInCart={cartQuantities[product.id] ?? 0}
              />
            ))}

        {/* Appending skeletons rather than showing a spinner UNDER the grid keeps the "more
            is coming, and it will look like this" promise, and keeps the scroll anchor
            stable while the real cards swap in. */}
        {isFetchingNextPage &&
          Array.from({ length: 4 }, (_, i) => <ProductCardSkeleton key={`next-${i}`} />)}
      </div>

      {/*
        THE ACCESSIBLE FALLBACK — and it is not optional.

        Infinite scroll with ONLY a scroll trigger is broken for a large set of real users:

        - KEYBOARD USERS never "scroll". They Tab. Tabbing to the last card and finding no
          way forward is a dead end — the content exists and is simply unreachable, which is
          a WCAG 2.1.1 (Keyboard) failure, not a nitpick.
        - SCREEN-READER USERS navigate by headings and landmarks, not by pixel offset, and
          get no signal that more content will appear if only they scroll past it.
        - THE FOOTER BECOMES UNREACHABLE for everyone. Every user who has tried to click
          "Contact us" on an infinite feed and watched it flee down the page has met this bug.
        - IT REMOVES USER CONTROL. Loading 400 products because someone scrolled quickly is
          hostile on a metered connection and on a low-memory device.

        So the sentinel is a PROGRESSIVE ENHANCEMENT layered on top of a real, focusable
        button. Everything the observer can do, the button can do; the observer just saves an
        able-bodied mouse user a click.
      */}
      <div className="mt-8 flex flex-col items-center gap-4">
        <div ref={sentinelRef} aria-hidden="true" className="h-px w-full" />

        {hasNextPage ? (
          <Button
            variant="outline"
            onClick={() => void fetchNextPage()}
            isLoading={isFetchingNextPage}
            disabled={isFetchingNextPage}
          >
            {isFetchingNextPage ? 'Loading more…' : 'Load more products'}
          </Button>
        ) : (
          !isPending &&
          products.length > 0 && (
            <p className="text-sm text-neutral-500 dark:text-neutral-400">
              You’ve reached the end — {total} products.
            </p>
          )
        )}

        {/* The button's own `isLoading` covers the click path; this covers the *scroll* path,
            where nothing was clicked and there is nothing else to announce from. */}
        {isFetchingNextPage && (
          <span role="status" className="sr-only">
            <Spinner size="sm" /> Loading more products
          </span>
        )}
      </div>
    </div>
  );
}
