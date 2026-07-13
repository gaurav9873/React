import { Badge } from '@/components/ui';
import type { OrderStatus } from '@/types/api';

/**
 * A lookup object, not a switch and not a chain of ternaries in JSX.
 *
 * Because it is typed as `Record<OrderStatus, ...>`, adding a status to the union in
 * `types/api.ts` makes THIS FILE stop compiling until the new case is handled. A `switch`
 * with a `default` — or a `status === 'paid' ? 'success' : 'neutral'` in the markup —
 * silently renders the new status as grey and nobody notices for a month. Exhaustiveness
 * you get from the compiler beats exhaustiveness you have to remember.
 */
const STATUS_CONFIG: Record<
  OrderStatus,
  { variant: 'neutral' | 'success' | 'warning' | 'danger' | 'brand'; label: string }
> = {
  pending: { variant: 'warning', label: 'Pending' },
  paid: { variant: 'brand', label: 'Paid' },
  shipped: { variant: 'brand', label: 'Shipped' },
  delivered: { variant: 'success', label: 'Delivered' },
  cancelled: { variant: 'danger', label: 'Cancelled' },
};

export function OrderStatusBadge({ status }: { status: OrderStatus }) {
  const { variant, label } = STATUS_CONFIG[status];

  // The label is real text inside the badge, not a colour-coded dot with a tooltip.
  // Colour is never the sole carrier of meaning (WCAG 1.4.1) — roughly 1 in 12 men cannot
  // reliably distinguish the amber "pending" pill from the green "delivered" one.
  return <Badge variant={variant}>{label}</Badge>;
}

export { STATUS_CONFIG as ORDER_STATUS_CONFIG };

/** Every status, in lifecycle order — used by the timeline and the admin filter. */
export const ORDER_STATUSES: OrderStatus[] = [
  'pending',
  'paid',
  'shipped',
  'delivered',
  'cancelled',
];
