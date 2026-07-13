import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { api, type ApiError } from '@/lib/apiClient';
import { keys } from '@/lib/queryKeys';
import type { Order, OrderStatus, PaginationMeta } from '@/types/api';

export interface OrdersQuery {
  page?: number;
  pageSize?: number;
  /** Admin-only: the customer list endpoint always scopes to the caller's own orders. */
  status?: OrderStatus | 'all';
}

/**
 * `GET /orders` returns the CALLER's orders — the server derives the user id from the
 * access token and never from a query parameter. If the client could pass `?userId=`, the
 * endpoint would be an IDOR: change the number in the URL, read someone else's orders.
 * The admin variant is a different authorisation check on the same route, not a different
 * parameter the client gets to set.
 */
export function useOrders({ page = 1, pageSize = 10, status }: OrdersQuery = {}) {
  return useQuery<{ items: Order[]; meta: PaginationMeta }, ApiError>({
    // The filters are part of the key. They must be, or page 2 would read page 1's cached
    // data — the cache is keyed by the question, and a different question is a different key.
    queryKey: [...keys.orders.lists(), { page, pageSize, status: status ?? 'all' }],
    queryFn: () =>
      api.getPage<Order>('/orders', {
        params: {
          page,
          pageSize,
          ...(status && status !== 'all' ? { status } : {}),
        },
      }),

    /**
     * `placeholderData: keepPreviousData` is the difference between paginated tables that
     * feel solid and ones that flicker. Without it, changing the page transitions the
     * query to `pending` with `data: undefined`, the list unmounts, the layout collapses to
     * the height of a spinner, and the scroll position jumps. With it, the previous page
     * stays on screen (flagged by `isPlaceholderData`, so we can dim it) until the new one
     * arrives. Note this replaced v4's `keepPreviousData: true` boolean in React Query v5.
     */
    placeholderData: keepPreviousData,

    // Orders change rarely and only through the user's own actions or an admin's. A minute
    // of staleness costs nothing and saves a refetch on every tab focus.
    staleTime: 60_000,
  });
}
