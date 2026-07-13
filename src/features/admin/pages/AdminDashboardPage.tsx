import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import {
  Package,
  ShoppingCart,
  IndianRupee,
  TriangleAlert,
  ArrowRight,
} from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { Alert, Button, Card, Skeleton, Badge } from '@/components/ui';
import { formatCurrency, formatRelative } from '@/lib/format';
import { useAdminProductList } from '../hooks/useAdminProducts';
import { useOrders } from '@/features/orders/hooks/useOrders';
import { OrderStatusBadge } from '@/features/orders/components/OrderStatusBadge';

const LOW_STOCK_THRESHOLD = 5;

/**
 * The dashboard aggregates two existing list endpoints on the client.
 *
 * This is a deliberate, and deliberately BOUNDED, shortcut. It is fine at demo scale
 * (a few hundred products, a few hundred orders) and it costs zero backend work. It does
 * NOT scale, and it is worth being explicit about why, because "just fetch it all and
 * reduce in the browser" is a real failure mode:
 *
 *   - Revenue computed from the first N orders is not revenue, it is the revenue of the
 *     first N orders. Any pagination boundary silently makes the number wrong.
 *   - You are shipping every row over the wire to compute one integer from it. A
 *     `SELECT COUNT(*), SUM(total)` on the server returns 16 bytes and runs in an index.
 *
 * The correct production answer is a `GET /admin/stats` endpoint that does the aggregation
 * in SQL. Knowing that the shortcut is a shortcut — and being able to say exactly where it
 * breaks — is the point.
 */
export function AdminDashboardPage() {
  const productsQuery = useAdminProductList({ page: 1, pageSize: 100 });
  const ordersQuery = useOrders({ page: 1, pageSize: 100 });

  /**
   * Derived DURING RENDER, not synced into state with an effect.
   *
   * The tempting-but-wrong version is `const [stats, setStats] = useState(); useEffect(() =>
   * setStats(compute(orders)), [orders])`. That renders once with stale/undefined stats,
   * then again with the right ones — a guaranteed flash of "₹0" — and it creates a second
   * source of truth that can silently drift from the query cache. If a value is a pure
   * function of other values you already have, compute it. `useMemo` here is only about
   * avoiding a re-reduce of 200 rows on unrelated re-renders; it is not what makes this
   * correct, it is what makes it cheap.
   */
  const stats = useMemo(() => {
    const products = productsQuery.data?.items ?? [];
    const orders = ordersQuery.data?.items ?? [];

    const revenue = orders
      // Cancelled orders were never money. Summing `total` across every status is the
      // single most common way a dashboard reports revenue that does not match finance's.
      .filter((order) => order.status !== 'cancelled' && order.status !== 'pending')
      .reduce((sum, order) => sum + order.total, 0);

    const lowStock = products.filter(
      (product) => product.isActive && product.stock <= LOW_STOCK_THRESHOLD,
    );

    return {
      productCount: productsQuery.data?.meta.total ?? 0,
      orderCount: ordersQuery.data?.meta.total ?? 0,
      revenue,
      lowStock,
    };
  }, [productsQuery.data, ordersQuery.data]);

  const isPending = productsQuery.isPending || ordersQuery.isPending;
  const error = productsQuery.error ?? ordersQuery.error;

  const recentOrders = (ordersQuery.data?.items ?? []).slice(0, 5);

  return (
    <div className="mx-auto max-w-6xl px-4 py-8">
      <h1 className="text-2xl font-semibold text-slate-900 dark:text-slate-100">
        Dashboard
      </h1>
      <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
        A snapshot of the store.
      </p>

      {error && (
        <div className="mt-6">
          <Alert variant="error" title="Some of this data failed to load">
            <p>{error.message}</p>
            <Button
              variant="outline"
              size="sm"
              className="mt-3"
              onClick={() => {
                void productsQuery.refetch();
                void ordersQuery.refetch();
              }}
            >
              Try again
            </Button>
          </Alert>
        </div>
      )}

      <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          icon={Package}
          label="Products"
          value={String(stats.productCount)}
          isPending={isPending}
        />
        <StatCard
          icon={ShoppingCart}
          label="Orders"
          value={String(stats.orderCount)}
          isPending={isPending}
        />
        <StatCard
          icon={IndianRupee}
          label="Revenue"
          // Never `₹${value}` by hand. formatCurrency owns grouping, the symbol and the
          // locale in one place — string-concatenated currency is how you ship "₹1299" to
          // a user whose locale writes "1,299".
          value={formatCurrency(stats.revenue)}
          hint="Paid, shipped and delivered orders"
          isPending={isPending}
        />
        <StatCard
          icon={TriangleAlert}
          label="Low stock"
          value={String(stats.lowStock.length)}
          hint={`${LOW_STOCK_THRESHOLD} or fewer left`}
          tone={stats.lowStock.length > 0 ? 'warning' : 'neutral'}
          isPending={isPending}
        />
      </div>

      <div className="mt-8 grid gap-6 lg:grid-cols-2">
        <Card>
          <Card.Header>
            <div className="flex items-center justify-between">
              <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                Recent orders
              </h2>
              <Link to="/admin/orders">
                <Button
                  variant="ghost"
                  size="sm"
                  rightIcon={<ArrowRight className="size-4" aria-hidden="true" />}
                >
                  All orders
                </Button>
              </Link>
            </div>
          </Card.Header>
          <Card.Body>
            {isPending ? (
              <Skeleton className="h-40 w-full" />
            ) : recentOrders.length === 0 ? (
              <p className="py-6 text-center text-sm text-slate-500 dark:text-slate-400">
                No orders yet.
              </p>
            ) : (
              <ul className="divide-y divide-slate-100 dark:divide-slate-800">
                {recentOrders.map((order) => (
                  <li key={order.id} className="flex items-center justify-between gap-4 py-3">
                    <div className="min-w-0">
                      <Link
                        to={`/orders/${order.id}`}
                        className="font-mono text-xs font-medium text-slate-900 hover:underline dark:text-slate-100"
                      >
                        {order.orderNumber}
                      </Link>
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        {formatRelative(order.createdAt)}
                      </p>
                    </div>
                    <div className="flex items-center gap-3">
                      <span className="text-sm tabular-nums text-slate-900 dark:text-slate-100">
                        {formatCurrency(order.total)}
                      </span>
                      <OrderStatusBadge status={order.status} />
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </Card.Body>
        </Card>

        <Card>
          <Card.Header>
            <div className="flex items-center justify-between">
              <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                Needs restocking
              </h2>
              <Link to="/admin/products">
                <Button
                  variant="ghost"
                  size="sm"
                  rightIcon={<ArrowRight className="size-4" aria-hidden="true" />}
                >
                  Manage
                </Button>
              </Link>
            </div>
          </Card.Header>
          <Card.Body>
            {isPending ? (
              <Skeleton className="h-40 w-full" />
            ) : stats.lowStock.length === 0 ? (
              <p className="py-6 text-center text-sm text-slate-500 dark:text-slate-400">
                Every active product has healthy stock.
              </p>
            ) : (
              <ul className="divide-y divide-slate-100 dark:divide-slate-800">
                {stats.lowStock.slice(0, 5).map((product) => (
                  <li key={product.id} className="flex items-center justify-between gap-4 py-3">
                    <span className="flex min-w-0 items-center gap-3">
                      <img
                        src={product.imageUrl}
                        alt=""
                        width={32}
                        height={32}
                        loading="lazy"
                        className="size-8 rounded object-cover"
                      />
                      <span className="truncate text-sm text-slate-900 dark:text-slate-100">
                        {product.title}
                      </span>
                    </span>
                    <Badge variant={product.stock === 0 ? 'danger' : 'warning'}>
                      {product.stock === 0 ? 'Out of stock' : `${product.stock} left`}
                    </Badge>
                  </li>
                ))}
              </ul>
            )}
          </Card.Body>
        </Card>
      </div>
    </div>
  );
}

interface StatCardProps {
  icon: LucideIcon;
  label: string;
  value: string;
  hint?: string;
  tone?: 'neutral' | 'warning';
  isPending: boolean;
}

function StatCard({ icon: Icon, label, value, hint, tone = 'neutral', isPending }: StatCardProps) {
  return (
    <Card>
      <Card.Body>
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <p className="text-xs font-medium uppercase tracking-wide text-slate-500 dark:text-slate-400">
              {label}
            </p>
            {isPending ? (
              <Skeleton className="mt-2 h-7 w-20" />
            ) : (
              <p className="mt-1 text-2xl font-semibold tabular-nums text-slate-900 dark:text-slate-100">
                {value}
              </p>
            )}
            {hint && (
              <p className="mt-1 text-xs text-slate-400 dark:text-slate-500">{hint}</p>
            )}
          </div>
          <span
            aria-hidden="true"
            className={
              tone === 'warning'
                ? 'rounded-lg bg-amber-50 p-2 text-amber-600 dark:bg-amber-950/40 dark:text-amber-400'
                : 'rounded-lg bg-slate-100 p-2 text-slate-500 dark:bg-slate-800 dark:text-slate-400'
            }
          >
            <Icon className="size-5" />
          </span>
        </div>
      </Card.Body>
    </Card>
  );
}

export default AdminDashboardPage;
