import { useQuery } from '@tanstack/react-query';
import { ApiError } from '@/lib/apiClient';
import { keys } from '@/lib/queryKeys';
import type { Product } from '@/types/api';
import { fetchProductBySlug } from '../api/productApi';

/** One product, by the slug in the route. */
export function useProduct(slug: string | undefined) {
  return useQuery<Product, ApiError>({
    // `slug!` is safe only because `enabled` gates the fetch. The key still has to be
    // built unconditionally — hooks cannot be called conditionally, and a key of
    // `['products','detail', undefined]` would be a real (useless) cache entry, so we
    // coerce to '' and simply never run the query.
    queryKey: keys.products.detail(slug ?? ''),
    queryFn: ({ signal }) => fetchProductBySlug(slug as string, signal),
    enabled: Boolean(slug),
    staleTime: 60_000,
    retry: (failureCount, error) => {
      // Retrying a 404 is pointless: the product does not exist and will not start
      // existing because we asked three more times. Retry only what could plausibly
      // succeed — `ApiError.isRetryable` is 5xx and network failures.
      if (error instanceof ApiError && !error.isRetryable) return false;
      return failureCount < 2;
    },
  });
}
