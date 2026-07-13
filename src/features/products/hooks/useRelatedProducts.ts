import { useQuery } from '@tanstack/react-query';
import { keys } from '@/lib/queryKeys';
import { fetchRelated } from '../api/productApi';

/**
 * "You may also like" — a strictly secondary rail.
 *
 * It is a SEPARATE query from `useProduct`, not a field on the product payload, and that
 * is a deliberate call: related products are slow to compute and non-critical, so keeping
 * them separate lets the detail page paint the moment the product itself arrives instead
 * of blocking the above-the-fold content on a recommendation query. Two round-trips, but
 * a far better Largest Contentful Paint.
 */
export function useRelatedProducts(productId: number | undefined) {
  return useQuery({
    queryKey: keys.products.related(productId ?? 0),
    queryFn: ({ signal }) => fetchRelated(productId as number, signal),
    enabled: productId != null,
    staleTime: 5 * 60_000,
    // A failed recommendation rail must never look like a broken page. Fail once, hide
    // the section, move on.
    retry: false,
  });
}
