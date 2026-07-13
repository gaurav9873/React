import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { keys } from '@/lib/queryKeys';
import { fetchReviews } from '../api/reviewApi';

/**
 * The key is built by EXTENDING the shared factory — `[...keys.reviews.forProduct(id),
 * { page }]` — never by inlining `['reviews', id, page]`.
 *
 * That prefix relationship is not stylistic; it is what makes invalidation work. After a
 * new review is posted, `invalidateQueries({ queryKey: keys.reviews.forProduct(id) })`
 * matches EVERY page of that product's reviews by prefix, in one call. Write the key by
 * hand in one file and get the order or a segment subtly wrong, and that invalidation
 * silently skips it: the user posts a review, the list does not update, and the bug reads
 * as "React Query is broken".
 */
export function useReviews(productId: number | undefined, page: number) {
  return useQuery({
    queryKey: [...keys.reviews.forProduct(productId ?? 0), { page }],
    queryFn: ({ signal }) => fetchReviews(productId as number, page, signal),
    enabled: productId != null,
    // Same reasoning as the catalogue: paging reviews should not blank the section and
    // collapse the page height under the user's scroll position.
    placeholderData: keepPreviousData,
    staleTime: 30_000,
  });
}
