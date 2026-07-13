import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Package, AlertTriangle } from 'lucide-react';
import {
  Alert,
  Button,
  Card,
  EmptyState,
  Pagination,
  Skeleton,
  SkeletonText,
} from '@/components/ui';
import { formatCurrency, formatDate, formatRelative } from '@/lib/format';
import { cn } from '@/lib/cn';
import { useOrders } from '../hooks/useOrders';
import { OrderStatusBadge } from '../components/OrderStatusBadge';

const PAGE_SIZE = 10;

/**
 * Order history.
 *
 * Every async surface in this app renders four states, and this page is the reference for
 * them: LOADING (a skeleton whose shape matches the real content, so the layout does not
 * jump when data lands), ERROR (with a retry the user can actually press — a dead-end
 * "something went wrong" is not an error state, it is an apology), EMPTY (distinct from
 * loading and from error: nothing is broken, there is simply nothing here yet), and
 * SUCCESS. Skipping the empty state is the most common omission, and it is the one that
 * makes a new user think the app is broken on their first visit.
 */
export function OrdersPage() {
  const [page, setPage] = useState(1);
  const { data, isPending, isError, error, refetch, isFetching, isPlaceholderData } =
    useOrders({ page, pageSize: PAGE_SIZE });

  return (
    <div className="mx-auto max-w-4xl px-4 py-8">
      <h1 className="text-2xl font-semibold text-slate-900 dark:text-slate-100">
        Your orders
      </h1>
      <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
        Track and review everything you&apos;ve bought from ShopSphere.
      </p>

      <div className="mt-6 space-y-4">
        {isPending && <OrdersSkeleton />}

        {isError && (
          <Alert
            variant="error"
            title="We couldn't load your orders"
          >
            <p>{error.message}</p>
            <Button
              variant="outline"
              size="sm"
              className="mt-3"
              onClick={() => void refetch()}
              leftIcon={<AlertTriangle className="size-4" aria-hidden="true" />}
            >
              Try again
            </Button>
          </Alert>
        )}

        {data && data.items.length === 0 && (
          <EmptyState
            icon={<Package className="size-8" aria-hidden="true" />}
            title="No orders yet"
            description="When you place an order it will show up here, with its status and receipt."
            action={
              <Link to="/products">
                <Button variant="primary">Browse products</Button>
              </Link>
            }
          />
        )}

        {data && data.items.length > 0 && (
          <>
            {/*
              While a page transition is in flight React Query keeps the previous page on
              screen (`keepPreviousData`). Dimming it is honest: the content is real but
              stale. `aria-busy` says the same thing to assistive tech, which cannot see
              the opacity change.
            */}
            <ul
              aria-busy={isFetching}
              className={cn(
                'space-y-4 transition-opacity',
                isPlaceholderData && 'opacity-60',
              )}
            >
              {data.items.map((order) => (
                <li key={order.id}>
                  <Card>
                    <Card.Body>
                      <div className="flex flex-wrap items-start justify-between gap-4">
                        <div>
                          <div className="flex items-center gap-3">
                            <h2 className="font-mono text-sm font-semibold text-slate-900 dark:text-slate-100">
                              {order.orderNumber}
                            </h2>
                            <OrderStatusBadge status={order.status} />
                          </div>
                          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                            {/* Both the absolute and the relative date. "3 days ago" is
                                what humans reason with; the exact date is what they need
                                when they're on the phone to support. <time> gives the
                                machine-readable value for free. */}
                            <time dateTime={order.createdAt}>{formatDate(order.createdAt)}</time>
                            <span className="mx-1.5">&middot;</span>
                            {formatRelative(order.createdAt)}
                          </p>
                        </div>

                        <div className="text-right">
                          <p className="text-sm font-semibold tabular-nums text-slate-900 dark:text-slate-100">
                            {formatCurrency(order.total)}
                          </p>
                          <p className="text-xs text-slate-500 dark:text-slate-400">
                            {order.items.length === 1
                              ? '1 item'
                              : `${order.items.length} items`}
                          </p>
                        </div>
                      </div>

                      <div className="mt-4 flex items-center justify-between gap-4">
                        <ul className="flex -space-x-2">
                          {order.items.slice(0, 4).map((item) => (
                            <li key={item.productId}>
                              <img
                                src={item.imageUrl}
                                alt=""
                                width={40}
                                height={40}
                                loading="lazy"
                                className="size-10 rounded-full border-2 border-white object-cover dark:border-slate-900"
                              />
                            </li>
                          ))}
                          {order.items.length > 4 && (
                            <li className="flex size-10 items-center justify-center rounded-full border-2 border-white bg-slate-100 text-xs font-medium text-slate-600 dark:border-slate-900 dark:bg-slate-800 dark:text-slate-300">
                              +{order.items.length - 4}
                            </li>
                          )}
                        </ul>

                        <Link to={`/orders/${order.id}`}>
                          <Button variant="outline" size="sm">
                            View details
                          </Button>
                        </Link>
                      </div>
                    </Card.Body>
                  </Card>
                </li>
              ))}
            </ul>

            {data.meta.totalPages > 1 && (
              <div className="pt-2">
                <Pagination
                  page={data.meta.page}
                  totalPages={data.meta.totalPages}
                  onPageChange={setPage}
                />
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}

/** The skeleton mirrors the real card's dimensions — that is the entire point of one. */
function OrdersSkeleton() {
  return (
    <ul className="space-y-4" aria-hidden="true">
      {Array.from({ length: 3 }, (_, index) => (
        <li key={index}>
          <Card>
            <Card.Body>
              <div className="flex items-start justify-between gap-4">
                <div className="w-1/2 space-y-2">
                  <Skeleton className="h-4 w-32" />
                  <SkeletonText lines={1} />
                </div>
                <Skeleton className="h-4 w-20" />
              </div>
              <div className="mt-4 flex gap-2">
                <Skeleton className="size-10 rounded-full" />
                <Skeleton className="size-10 rounded-full" />
              </div>
            </Card.Body>
          </Card>
        </li>
      ))}
    </ul>
  );
}

export default OrdersPage;
