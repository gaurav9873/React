import { useQuery } from '@tanstack/react-query';
import { api, ApiError } from '@/lib/apiClient';
import { keys } from '@/lib/queryKeys';
import type { Order } from '@/types/api';

/**
 * A single order.
 *
 * `enabled` guards the query against a `NaN` id from a malformed URL — without it, React
 * Query would happily fire `GET /orders/NaN` on mount. `enabled: false` leaves the query
 * in `pending` with `fetchStatus: 'idle'`, which is why you check `isLoading` (pending AND
 * fetching) rather than `isPending` when a query can be disabled; otherwise a disabled
 * query renders a spinner forever.
 */
export function useOrder(orderId: number) {
  return useQuery<Order, ApiError>({
    queryKey: keys.orders.detail(orderId),
    queryFn: () => api.get<Order>(`/orders/${orderId}`),
    enabled: Number.isFinite(orderId) && orderId > 0,

    // A 404 or a 403 is a permanent answer: the order does not exist, or it is not yours.
    // Retrying it three times is three round-trips to be told the same thing, and it
    // delays the "not found" screen by a couple of seconds for no benefit whatsoever.
    retry: (failureCount, error) =>
      error instanceof ApiError && error.isRetryable && failureCount < 2,

    staleTime: 60_000,
  });
}
