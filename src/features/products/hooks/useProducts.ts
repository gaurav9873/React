import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { keys } from '@/lib/queryKeys';
import type { ProductQuery } from '@/types/api';
import { canonicalizeQuery, fetchProducts } from '../api/productApi';

/**
 * The catalogue's read hook.
 *
 * The single most important line here is `placeholderData: keepPreviousData`.
 *
 * WITHOUT IT: every filter change produces a new query key, the new key has no cached
 * data, so `data` is `undefined` and `isPending` is true — the grid unmounts and is
 * replaced by skeletons on EVERY KEYSTROKE. The page flickers, the scroll position jumps,
 * and the layout shifts twice per character typed.
 *
 * WITH IT: React Query keeps serving the previous key's data while the new key loads, and
 * flags it as `isPlaceholderData`. The grid stays on screen, we dim it to ~60% opacity to
 * signal "this is stale, fresher data is coming", and it swaps in place when it lands.
 *
 * `keepPreviousData` vs `initialData` — a favourite interview distinction:
 *   - `initialData` is *seed data for the cache*. React Query treats it as REAL, cached
 *     data for that key: it is persisted, it participates in staleTime (so with a
 *     staleTime > 0 it can suppress the fetch entirely), and `isPlaceholderData` is false.
 *     Use it when you genuinely already have the server's answer — e.g. an SSR payload, or
 *     a list item you can seed a detail page from.
 *   - `placeholderData` is *display-only data*. It never enters the cache, it never
 *     suppresses the fetch, and it is flagged so the UI can tell the difference. Use it
 *     when you want something on screen that you know is not the answer to THIS key.
 *
 * Getting these backwards is how you end up with a "why does my list show the wrong
 * page's data even after a refetch?" bug: `initialData` told React Query the stale page
 * WAS the fresh data for the new key.
 */
export function useProducts(query: ProductQuery) {
  // Canonicalise before it ever reaches the key. `{ q: '' }` and `{}` must not be two
  // cache entries for the same result set. See `canonicalizeQuery`.
  const canonical = canonicalizeQuery(query);

  return useQuery({
    queryKey: keys.products.list(canonical),
    queryFn: ({ signal }) => fetchProducts(canonical, signal),
    placeholderData: keepPreviousData,
    // The catalogue is not a trading terminal. 30s of staleness is free: it makes
    // back-navigation from a product page instant instead of re-fetching a grid the user
    // saw two seconds ago.
    staleTime: 30_000,
  });
}
