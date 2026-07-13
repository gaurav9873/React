import { useCallback, useRef } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { api, ApiError } from '@/lib/apiClient';
import { keys } from '@/lib/queryKeys';
import type { CheckoutPayload, Order } from '@/types/api';

/**
 * The checkout mutation.
 *
 * Note what it does NOT do: no optimistic update. Optimism is for cheap, reversible,
 * near-certain writes (toggling a like). Placing an order is none of those — it can fail
 * on stock, on payment, on validation — and rendering a fake "order placed" screen that
 * we then have to snatch back is far worse than a two-second spinner. Choosing NOT to be
 * optimistic is as much of a design decision as choosing to be, and knowing the difference
 * is the actual interview answer.
 *
 * ── IDEMPOTENCY ──────────────────────────────────────────────────────────────
 *
 * `POST /orders` debits stock. The dangerous case is not "the request failed" — it is
 * "the request SUCCEEDED and the response was lost." The user's train goes into a tunnel
 * as the 201 comes back; they see a spinner, get impatient, and tap "Place order" again.
 * The client genuinely cannot distinguish that from a request that never arrived, so a
 * blind retry places a second, identical order and charges the card twice. This is the
 * single most common way real shops double-charge people.
 *
 * The fix is an IDEMPOTENCY KEY: one UUID per checkout ATTEMPT, held in a ref so it stays
 * identical across re-renders and across retries of that attempt. The server stores it
 * under a UNIQUE (user_id, idempotency_key) constraint, so a replay returns the ORIGINAL
 * order instead of creating a new one — a retry becomes indistinguishable from a success.
 *
 * A ref, not state, because changing it must NOT trigger a render — it is exactly the
 * "mutable instance variable that survives renders" job `useRef` exists for. And a new key
 * is minted only after a SUCCESS: the next order the user places is a genuinely new
 * intent, and reusing the key would make the server hand back the previous order forever.
 *
 * With the key in place, `retry` would now be safe. It is still left off deliberately —
 * an automatic retry on a failed order hides the failure from the user, who deserves to
 * see "out of stock" immediately rather than three seconds later.
 */
export function useCheckout() {
  const queryClient = useQueryClient();

  // `crypto.randomUUID()` is native in every browser this app supports — no uuid package
  // needed. It requires a secure context (https or localhost), which checkout always is.
  const idempotencyKey = useRef<string>(crypto.randomUUID());

  const rotateKey = useCallback(() => {
    idempotencyKey.current = crypto.randomUUID();
  }, []);

  const mutation = useMutation<Order, ApiError, CheckoutPayload>({
    mutationFn: (payload) =>
      api.post<Order>('/orders', { ...payload, idempotencyKey: idempotencyKey.current }),
    retry: false,

    onSuccess: (order) => {
      // Seed the detail cache with the order the server just handed us. The confirmation
      // page can then render instantly instead of firing GET /orders/:id for data we are
      // already holding — and the query still refetches in the background if it goes stale.
      queryClient.setQueryData(keys.orders.detail(order.id), order);

      // Two invalidations, two distinct reasons:
      //  - orders.all: the user has a new order; every list of orders is now wrong.
      //  - products.all: placing an order DECREMENTED STOCK on the server. The catalogue,
      //    the product detail page and the admin table are all holding stale stock counts.
      //    Forgetting this is how a user adds a now-sold-out item straight back to the cart.
      void queryClient.invalidateQueries({ queryKey: keys.orders.all });
      void queryClient.invalidateQueries({ queryKey: keys.products.all });

      // This order is settled. The NEXT one the user places is a new intent and must carry
      // a new key — otherwise the server would keep returning this same order forever.
      rotateKey();
    },
  });

  return mutation;
}
