import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Inbox } from 'lucide-react';
import {
  Alert,
  Button,
  Card,
  EmptyState,
  Pagination,
  Select,
  Skeleton,
} from '@/components/ui';
import { formatCurrency, formatDate } from '@/lib/format';
import { cn } from '@/lib/cn';
import type { OrderStatus } from '@/types/api';
import { useOrders } from '@/features/orders/hooks/useOrders';
import { useUpdateOrderStatus } from '@/features/orders/hooks/useUpdateOrderStatus';
import {
  ORDER_STATUSES,
  OrderStatusBadge,
} from '@/features/orders/components/OrderStatusBadge';

const PAGE_SIZE = 15;

type StatusFilter = OrderStatus | 'all';

const FILTER_OPTIONS = [
  { value: 'all', label: 'All statuses' },
  ...ORDER_STATUSES.map((status) => ({
    value: status,
    label: status[0]!.toUpperCase() + status.slice(1),
  })),
];

const STATUS_OPTIONS = ORDER_STATUSES.map((status) => ({
  value: status,
  label: status[0]!.toUpperCase() + status.slice(1),
}));

export function AdminOrdersPage() {
  const [status, setStatus] = useState<StatusFilter>('all');
  const [page, setPage] = useState(1);

  useEffect(() => {
    setPage(1);
  }, [status]);

  const { data, isPending, isError, error, refetch, isPlaceholderData } = useOrders({
    page,
    pageSize: PAGE_SIZE,
    status,
  });

  const updateStatus = useUpdateOrderStatus();

  return (
    <div className="mx-auto max-w-6xl px-4 py-8">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold text-slate-900 dark:text-slate-100">
            Orders
          </h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            {data ? `${data.meta.total} orders` : 'Loading orders…'}
          </p>
        </div>

        <div className="w-52">
          <Select
            label="Filter by status"
            options={FILTER_OPTIONS}
            value={status}
            onChange={(event) => setStatus(event.target.value as StatusFilter)}
          />
        </div>
      </header>

      <Card className="mt-6">
        <Card.Body>
          {isPending && (
            <div className="space-y-3" aria-hidden="true">
              {Array.from({ length: 5 }, (_, index) => (
                <Skeleton key={index} className="h-12 w-full" />
              ))}
            </div>
          )}

          {isError && (
            <Alert variant="error" title="We couldn't load the orders">
              <p>{error.message}</p>
              <Button variant="outline" size="sm" className="mt-3" onClick={() => void refetch()}>
                Try again
              </Button>
            </Alert>
          )}

          {data && data.items.length === 0 && (
            <EmptyState
              icon={<Inbox className="size-8" aria-hidden="true" />}
              title="No orders here"
              description={
                status === 'all'
                  ? 'Once customers start buying, their orders show up here.'
                  : `No orders currently have the “${status}” status.`
              }
              action={
                status !== 'all' ? (
                  <Button variant="outline" onClick={() => setStatus('all')}>
                    Show all orders
                  </Button>
                ) : undefined
              }
            />
          )}

          {data && data.items.length > 0 && (
            <div
              className={cn(
                'overflow-x-auto transition-opacity',
                isPlaceholderData && 'opacity-60',
              )}
            >
              <table className="w-full text-left text-sm">
                <caption className="sr-only">
                  All customer orders. The status column can be changed inline.
                </caption>
                <thead className="border-b border-slate-200 text-xs uppercase tracking-wide text-slate-500 dark:border-slate-800 dark:text-slate-400">
                  <tr>
                    <th scope="col" className="py-2 pr-4 font-medium">Order</th>
                    <th scope="col" className="py-2 pr-4 font-medium">Placed</th>
                    <th scope="col" className="py-2 pr-4 text-right font-medium">Items</th>
                    <th scope="col" className="py-2 pr-4 text-right font-medium">Total</th>
                    <th scope="col" className="py-2 pr-4 font-medium">Status</th>
                    <th scope="col" className="py-2 pr-4 font-medium">Change status</th>
                    <th scope="col" className="py-2 text-right font-medium">
                      <span className="sr-only">Actions</span>
                    </th>
                  </tr>
                </thead>

                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {data.items.map((order) => {
                    // `variables` tells us WHICH order is currently mutating. Without this
                    // check, `isPending` would disable the dropdown on every row in the
                    // table while any single row was saving.
                    const isSaving =
                      updateStatus.isPending && updateStatus.variables?.orderId === order.id;

                    return (
                      <tr key={order.id}>
                        <th scope="row" className="py-3 pr-4 font-mono text-xs font-normal">
                          {order.orderNumber}
                        </th>
                        <td className="py-3 pr-4 text-slate-500 dark:text-slate-400">
                          <time dateTime={order.createdAt}>{formatDate(order.createdAt)}</time>
                        </td>
                        <td className="py-3 pr-4 text-right tabular-nums">
                          {order.items.reduce((sum, item) => sum + item.quantity, 0)}
                        </td>
                        <td className="py-3 pr-4 text-right tabular-nums">
                          {formatCurrency(order.total)}
                        </td>
                        <td className="py-3 pr-4">
                          <OrderStatusBadge status={order.status} />
                        </td>
                        <td className="py-3 pr-4">
                          {/*
                            The label is visually hidden, NOT omitted. The column header
                            already tells a sighted user what the dropdown is; a screen-
                            reader user tabbing straight into row 12's control gets no such
                            context, so the label has to name the ORDER. `[&_label]:sr-only`
                            clips the Select's own <label> rather than dropping it — the
                            association survives, the visual clutter does not. Passing
                            `aria-label` instead would work too, but it would silently
                            override the real <label> the component renders, and two
                            competing names on one control is a bug waiting to happen.
                          */}
                          <span className="block [&_label]:sr-only">
                            <Select
                              label={`Change status of order ${order.orderNumber}`}
                              options={STATUS_OPTIONS}
                              value={order.status}
                              disabled={isSaving}
                              onChange={(event) =>
                                updateStatus.mutate({
                                  orderId: order.id,
                                  status: event.target.value as OrderStatus,
                                })
                              }
                            />
                          </span>
                        </td>
                        <td className="py-3 text-right">
                          <Link to={`/orders/${order.id}`}>
                            <Button variant="ghost" size="sm">
                              View
                            </Button>
                          </Link>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </Card.Body>

        {data && data.meta.totalPages > 1 && (
          <Card.Footer>
            <Pagination
              page={data.meta.page}
              totalPages={data.meta.totalPages}
              onPageChange={setPage}
            />
          </Card.Footer>
        )}
      </Card>
    </div>
  );
}

export default AdminOrdersPage;
