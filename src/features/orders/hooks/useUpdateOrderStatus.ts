import { useMutation, useQueryClient } from '@tanstack/react-query';
import { api, type ApiError } from '@/lib/apiClient';
import { keys } from '@/lib/queryKeys';
import { useToast } from '@/context/ToastContext';
import type { Order, OrderStatus } from '@/types/api';

interface UpdateStatusVars {
  orderId: number;
  status: OrderStatus;
}

/**
 * Admin: move an order along its lifecycle.
 *
 * This one IS optimistic, and the reasoning is the mirror image of `useCheckout`'s: the
 * write is a single enum column, the admin already knows what the value should be, the
 * failure rate is near zero, and rolling back is trivial. Making an admin wait 400ms and
 * watch a spinner to change a dropdown they will change forty more times in the next hour
 * is a worse experience than the vanishingly rare rollback.
 *
 * `onSettled` invalidates whether we succeeded or failed. On success it reconciles our
 * guess with the server's truth (which may include fields we did not touch, like an
 * `updatedAt`); on failure it re-reads after the rollback so we cannot be left displaying
 * a stale optimistic value if the rollback and a concurrent refetch interleave badly.
 */
export function useUpdateOrderStatus() {
  const queryClient = useQueryClient();
  const { toast } = useToast();

  return useMutation<Order, ApiError, UpdateStatusVars, { previous?: Order }>({
    mutationFn: ({ orderId, status }) =>
      api.patch<Order>(`/orders/${orderId}/status`, { status }),

    onMutate: async ({ orderId, status }) => {
      // Cancel in-flight reads for this key FIRST. An already-running GET that resolves
      // after our optimistic write would overwrite it with pre-mutation data, and the UI
      // would visibly snap back to the old status for no apparent reason.
      await queryClient.cancelQueries({ queryKey: keys.orders.detail(orderId) });

      const previous = queryClient.getQueryData<Order>(keys.orders.detail(orderId));

      if (previous) {
        queryClient.setQueryData<Order>(keys.orders.detail(orderId), {
          ...previous,
          status,
        });
      }

      // Whatever we return here lands in `context` in onError/onSettled. This is the
      // snapshot we roll back to.
      return { previous };
    },

    onError: (error, { orderId }, context) => {
      if (context?.previous) {
        queryClient.setQueryData(keys.orders.detail(orderId), context.previous);
      }
      toast(error.message, 'error');
    },

    onSuccess: (order) => {
      toast(`Order ${order.orderNumber} is now ${order.status}.`, 'success');
    },

    onSettled: (_data, _error, { orderId }) => {
      void queryClient.invalidateQueries({ queryKey: keys.orders.detail(orderId) });
      // The lists show the status column too, so they are stale as well.
      void queryClient.invalidateQueries({ queryKey: keys.orders.lists() });
    },
  });
}
