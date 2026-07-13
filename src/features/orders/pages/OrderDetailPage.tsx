import { Link, useParams } from 'react-router-dom';
import { Check, Circle, XCircle, ArrowLeft } from 'lucide-react';
import {
  Alert,
  Breadcrumbs,
  Button,
  Card,
  EmptyState,
  FullPageSpinner,
} from '@/components/ui';
import { formatCurrency, formatDate } from '@/lib/format';
import { cn } from '@/lib/cn';
import type { Order, OrderStatus } from '@/types/api';
import { useOrder } from '../hooks/useOrder';
import { OrderStatusBadge } from '../components/OrderStatusBadge';

/** The happy path, in order. `cancelled` is not on it — it is an exit, not a stage. */
const TIMELINE: Array<{ status: OrderStatus; label: string; description: string }> = [
  { status: 'pending', label: 'Order placed', description: 'We have your order.' },
  { status: 'paid', label: 'Payment confirmed', description: 'Payment cleared.' },
  { status: 'shipped', label: 'Shipped', description: 'On its way to you.' },
  { status: 'delivered', label: 'Delivered', description: 'Enjoy your purchase.' },
];

export function OrderDetailPage() {
  // Route params are STRINGS, always — `useParams` cannot know your route pattern. Parsing
  // once here (rather than passing `id!` around and coercing at each use site) means the
  // rest of the file works with a `number`, and the `enabled` guard in `useOrder` catches
  // the `NaN` that a hand-edited URL like /orders/abc produces.
  const { id } = useParams<{ id: string }>();
  const orderId = Number(id);

  const { data: order, isLoading, isError, error, refetch } = useOrder(orderId);

  if (isLoading) return <FullPageSpinner />;

  if (isError) {
    const notFound = error.status === 404 || error.status === 403;
    return (
      <div className="mx-auto max-w-2xl px-4 py-16">
        {notFound ? (
          <EmptyState
            icon={<XCircle className="size-8" aria-hidden="true" />}
            title="Order not found"
            // Deliberately the same message for 404 and 403. Telling an attacker "this
            // order exists but is not yours" leaks the existence of other users' orders —
            // an enumeration oracle. "Not found" is the correct answer to both.
            description="We couldn't find that order. It may have been removed, or it isn't yours."
            action={
              <Link to="/orders">
                <Button variant="primary">Back to your orders</Button>
              </Link>
            }
          />
        ) : (
          <Alert variant="error" title="We couldn't load this order">
            <p>{error.message}</p>
            <Button variant="outline" size="sm" className="mt-3" onClick={() => void refetch()}>
              Try again
            </Button>
          </Alert>
        )}
      </div>
    );
  }

  if (!order) return null;

  return (
    <div className="mx-auto max-w-4xl px-4 py-8">
      <Breadcrumbs
        items={[
          { label: 'Home', to: '/' },
          { label: 'Orders', to: '/orders' },
          { label: order.orderNumber },
        ]}
      />

      <header className="mt-4 flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="font-mono text-xl font-semibold text-slate-900 dark:text-slate-100">
            {order.orderNumber}
          </h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Placed on <time dateTime={order.createdAt}>{formatDate(order.createdAt)}</time>
          </p>
        </div>
        <OrderStatusBadge status={order.status} />
      </header>

      <div className="mt-8 grid gap-8 lg:grid-cols-[1fr_320px]">
        <div className="space-y-6">
          <Card>
            <Card.Header>
              <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                Progress
              </h2>
            </Card.Header>
            <Card.Body>
              <StatusTimeline status={order.status} />
            </Card.Body>
          </Card>

          <Card>
            <Card.Header>
              <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                Items
              </h2>
            </Card.Header>
            <Card.Body>
              <ul className="divide-y divide-slate-200 dark:divide-slate-800">
                {order.items.map((item) => (
                  <li key={item.productId} className="flex gap-4 py-4">
                    <img
                      src={item.imageUrl}
                      alt=""
                      width={64}
                      height={64}
                      loading="lazy"
                      className="size-16 rounded-md object-cover"
                    />
                    <div className="min-w-0 flex-1">
                      {/* `item.title` and `item.unitPrice` are the SNAPSHOT taken at
                          purchase time, not a join onto the live product. If the shop
                          renames the product or drops its price tomorrow, this order still
                          says what the customer actually bought and what they actually
                          paid. An order that mutates when the catalogue does is a receipt
                          you cannot trust — and, in most jurisdictions, an accounting bug. */}
                      <p className="text-sm font-medium text-slate-900 dark:text-slate-100">
                        {item.title}
                      </p>
                      <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                        {formatCurrency(item.unitPrice)} &times; {item.quantity}
                      </p>
                    </div>
                    <p className="text-sm font-medium tabular-nums text-slate-900 dark:text-slate-100">
                      {formatCurrency(item.unitPrice * item.quantity)}
                    </p>
                  </li>
                ))}
              </ul>
            </Card.Body>
          </Card>
        </div>

        <aside className="space-y-6">
          <Card>
            <Card.Header>
              <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                Shipping address
              </h2>
            </Card.Header>
            <Card.Body>
              <ShippingAddress order={order} />
            </Card.Body>
          </Card>

          <Card>
            <Card.Header>
              <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                Payment summary
              </h2>
            </Card.Header>
            <Card.Body>
              <dl className="space-y-2 text-sm">
                <Row label="Subtotal" value={formatCurrency(order.subtotal)} />
                <Row
                  label="Shipping"
                  value={order.shipping === 0 ? 'Free' : formatCurrency(order.shipping)}
                />
                <Row label="Tax" value={formatCurrency(order.tax)} />
                <div className="flex justify-between border-t border-slate-200 pt-2 dark:border-slate-800">
                  <dt className="font-semibold text-slate-900 dark:text-slate-100">Total</dt>
                  <dd className="font-semibold tabular-nums text-slate-900 dark:text-slate-100">
                    {/* Straight from the Order row. The client never recomputed this —
                        it is the amount the server charged, and the only number here
                        that is authoritative. */}
                    {formatCurrency(order.total)}
                  </dd>
                </div>
              </dl>
            </Card.Body>
          </Card>

          <Link to="/orders">
            <Button
              variant="ghost"
              fullWidth
              leftIcon={<ArrowLeft className="size-4" aria-hidden="true" />}
            >
              Back to orders
            </Button>
          </Link>
        </aside>
      </div>
    </div>
  );
}

function ShippingAddress({ order }: { order: Order }) {
  const a = order.shippingAddress;
  return (
    <address className="text-sm not-italic leading-relaxed text-slate-700 dark:text-slate-300">
      <span className="font-medium text-slate-900 dark:text-slate-100">{a.fullName}</span>
      <br />
      {a.line1}
      {a.line2 && (
        <>
          <br />
          {a.line2}
        </>
      )}
      <br />
      {a.city}, {a.state} {a.postalCode}
      <br />
      {a.country}
      <br />
      <span className="text-slate-500 dark:text-slate-400">{a.phone}</span>
    </address>
  );
}

/**
 * The status timeline.
 *
 * It is an ordered list, and each step's state is spelled out in visually-hidden text
 * ("completed" / "current" / "not started") because the only visual signal is a filled vs
 * hollow circle — which is exactly the kind of meaning-by-appearance that disappears
 * entirely for a screen-reader user.
 */
function StatusTimeline({ status }: { status: OrderStatus }) {
  if (status === 'cancelled') {
    return (
      <Alert variant="warning" title="Order cancelled">
        This order was cancelled and will not be delivered. Any payment taken has been
        refunded to the original method.
      </Alert>
    );
  }

  const currentIndex = TIMELINE.findIndex((step) => step.status === status);

  return (
    <ol className="relative space-y-6">
      {TIMELINE.map((step, index) => {
        const isComplete = index < currentIndex;
        const isCurrent = index === currentIndex;
        const state = isComplete ? 'completed' : isCurrent ? 'current' : 'not started';

        return (
          <li key={step.status} className="flex gap-4">
            <div className="flex flex-col items-center">
              <span
                aria-hidden="true"
                className={cn(
                  'flex size-7 shrink-0 items-center justify-center rounded-full border-2',
                  (isComplete || isCurrent) &&
                    'border-indigo-600 bg-indigo-600 text-white',
                  !isComplete &&
                    !isCurrent &&
                    'border-slate-300 text-slate-300 dark:border-slate-700 dark:text-slate-700',
                )}
              >
                {isComplete || isCurrent ? (
                  <Check className="size-4" />
                ) : (
                  <Circle className="size-2 fill-current" />
                )}
              </span>
              {index < TIMELINE.length - 1 && (
                <span
                  aria-hidden="true"
                  className={cn(
                    'mt-1 w-0.5 flex-1',
                    isComplete ? 'bg-indigo-600' : 'bg-slate-200 dark:bg-slate-800',
                  )}
                />
              )}
            </div>

            <div className="pb-2">
              <p
                className={cn(
                  'text-sm font-medium',
                  isCurrent
                    ? 'text-slate-900 dark:text-slate-100'
                    : 'text-slate-500 dark:text-slate-400',
                )}
              >
                {step.label}
                <span className="sr-only"> — {state}</span>
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400">{step.description}</p>
            </div>
          </li>
        );
      })}
    </ol>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex justify-between gap-4">
      <dt className="text-slate-600 dark:text-slate-400">{label}</dt>
      <dd className="tabular-nums text-slate-900 dark:text-slate-100">{value}</dd>
    </div>
  );
}

export default OrderDetailPage;
