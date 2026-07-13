import { useInfiniteQuery } from '@tanstack/react-query';
import { keys } from '@/lib/queryKeys';
import type { ProductQuery } from '@/types/api';
import { canonicalizeQuery, fetchProducts } from '../api/productApi';

/**
 * Infinite scroll over the same catalogue endpoint.
 *
 * OFFSET vs CURSOR PAGINATION — the trade-off this hook is living with.
 *
 * Our API is OFFSET-based (`?page=3`), which is easy to build, allows jumping to an
 * arbitrary page, and gives you a real `totalPages` for a pager. Its cost shows up
 * precisely in the infinite-scroll case, where pages are accumulated into one list:
 *
 *   - DUPLICATES: you load page 1 (items 1-12). Someone inserts a new product that sorts
 *     to the top. Page 2 is now items 13-24 of a list that shifted down by one — so the
 *     old item 12 is served again and appears twice in your accumulated array.
 *   - SKIPPED ITEMS: the mirror image. A product is deleted (or filtered out) between the
 *     two requests, the window slides up, and one item is never returned at all. Nobody
 *     ever notices this one in QA — it just quietly under-reports.
 *   - COST: `OFFSET 10000 LIMIT 12` still makes the database walk and discard 10,000 rows.
 *
 * A CURSOR (`?after=<opaque-token>` encoding the last row's sort key + id) fixes all
 * three: it is a stable "everything after THIS row", so concurrent inserts/deletes shift
 * nothing, and the DB can seek straight to it via the index. What you give up is random
 * page access — you cannot ask a cursor API for "page 7" — which is exactly why the
 * paginated catalogue and the infinite catalogue can genuinely want different backends.
 *
 * We stay on offset here because that is the endpoint we have, and we key the React Query
 * cache on the filters so a filter change starts a fresh accumulation rather than
 * appending page 1 of the new filter to page 3 of the old one.
 */
export function useInfiniteProducts(query: ProductQuery) {
  const canonical = canonicalizeQuery(query);

  // `page` is owned by the infinite query's pageParam machinery, not by the caller. If a
  // stray `page` leaked into the key, changing it would silently restart the accumulation.
  const { page: _ignoredPage, ...filters } = canonical;

  return useInfiniteQuery({
    queryKey: keys.products.infinite(filters),
    queryFn: ({ pageParam, signal }) =>
      fetchProducts({ ...filters, page: pageParam }, signal),
    initialPageParam: 1,
    // Returning `undefined` is how you say "there is no next page" — that is what flips
    // `hasNextPage` to false. Deriving it from the SERVER's `hasNextPage` rather than from
    // `items.length === pageSize` avoids the classic off-by-one where a final page that
    // happens to be exactly full makes the UI fetch one more, empty page.
    getNextPageParam: (lastPage) =>
      lastPage.meta.hasNextPage ? lastPage.meta.page + 1 : undefined,
    staleTime: 30_000,
    // The under-discussed cost of infinite queries: a background refetch re-fetches EVERY
    // page currently held, sequentially. Scroll to page 40, tab away, tab back, and you
    // fire 40 requests and hold 40 pages of products in memory. `maxPages` caps the window
    // (old pages are dropped from the far end), bounding both the memory and the refetch.
    maxPages: 20,
  });
}
