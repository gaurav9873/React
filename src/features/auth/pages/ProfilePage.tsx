import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { LogOut, ShieldCheck } from 'lucide-react';
import {
  Alert,
  Avatar,
  Badge,
  Button,
  Card,
  EmptyState,
  FullPageSpinner,
  Skeleton,
} from '@/components/ui';
import { api, type ApiError } from '@/lib/apiClient';
import { keys } from '@/lib/queryKeys';
import { formatDate, formatCurrency, formatRelative } from '@/lib/format';
import { useAuth } from '@/context/AuthContext';
import { useToast } from '@/context/ToastContext';
import type { User } from '@/types/api';
import { useOrders } from '@/features/orders/hooks/useOrders';
import { OrderStatusBadge } from '@/features/orders/components/OrderStatusBadge';
// Reaching across features. The upload widget is generic enough that in a larger codebase
// it would be promoted to `src/components/` — it is here only because the admin panel was
// its first consumer. Worth flagging rather than duplicating it: two copies of a component
// with a URL.revokeObjectURL cleanup in it is two places to get that cleanup wrong.
import { ImageUpload } from '@/features/admin/components/ImageUpload';

export function ProfilePage() {
  const { user, status, logout } = useAuth();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [isEditingAvatar, setEditingAvatar] = useState(false);

  const ordersQuery = useOrders({ page: 1, pageSize: 5 });

  /**
   * The avatar mutation takes only a URL. The FILE never touches this endpoint — it went to
   * `POST /uploads/image`, which is a separate, separately rate-limited, separately
   * size-capped route. Keeping "store a blob" and "update a row" apart means the profile
   * endpoint stays a small JSON handler that cannot be used to fill the disk.
   */
  const updateAvatar = useMutation<User, ApiError, string | null>({
    mutationFn: (avatarUrl) => api.patch<User>('/auth/me', { avatarUrl }),
    onSuccess: (updated) => {
      queryClient.setQueryData(keys.auth.me, updated);
      toast('Profile photo updated.', 'success');
      setEditingAvatar(false);
    },
    onError: (error) => toast(error.message, 'error'),
  });

  if (status === 'bootstrapping') return <FullPageSpinner />;

  // The route is already behind ProtectedRoute; this is a type narrowing, not a second
  // auth check. Guarding in one place (the router) and narrowing in another (here) is the
  // right split — scattering `if (!user) redirect` through every page is how one of them
  // gets forgotten.
  if (!user) return null;

  return (
    <div className="mx-auto max-w-4xl px-4 py-8">
      <h1 className="text-2xl font-semibold text-slate-900 dark:text-slate-100">
        Your profile
      </h1>

      <div className="mt-6 grid gap-6 lg:grid-cols-[320px_1fr]">
        <Card>
          <Card.Body>
            <div className="flex flex-col items-center gap-4 text-center">
              {isEditingAvatar ? (
                <div className="w-full">
                  <ImageUpload
                    label="Profile photo"
                    shape="circle"
                    value={user.avatarUrl}
                    onChange={(url) => updateAvatar.mutate(url)}
                  />
                  <Button
                    variant="ghost"
                    size="sm"
                    fullWidth
                    className="mt-3"
                    onClick={() => setEditingAvatar(false)}
                  >
                    Done
                  </Button>
                </div>
              ) : (
                <>
                  {/* `name` is the fallback: an Avatar with no src renders initials, not a
                      broken-image icon. The alt text is handled inside the component — a
                      decorative avatar next to a visible name should not repeat it. */}
                  <Avatar src={user.avatarUrl} name={user.name} size="lg" />

                  <div>
                    <p className="text-lg font-semibold text-slate-900 dark:text-slate-100">
                      {user.name}
                    </p>
                    <p className="text-sm text-slate-500 dark:text-slate-400">{user.email}</p>
                  </div>

                  {user.role === 'admin' && (
                    <Badge variant="brand">
                      <span className="inline-flex items-center gap-1">
                        <ShieldCheck className="size-3.5" aria-hidden="true" />
                        Administrator
                      </span>
                    </Badge>
                  )}

                  <Button
                    variant="outline"
                    size="sm"
                    fullWidth
                    onClick={() => setEditingAvatar(true)}
                    isLoading={updateAvatar.isPending}
                  >
                    Change photo
                  </Button>
                </>
              )}
            </div>

            <dl className="mt-6 space-y-3 border-t border-slate-200 pt-4 text-sm dark:border-slate-800">
              <div className="flex justify-between gap-4">
                <dt className="text-slate-500 dark:text-slate-400">Member since</dt>
                <dd className="text-slate-900 dark:text-slate-100">
                  <time dateTime={user.createdAt}>{formatDate(user.createdAt)}</time>
                </dd>
              </div>
              <div className="flex justify-between gap-4">
                <dt className="text-slate-500 dark:text-slate-400">Account type</dt>
                <dd className="capitalize text-slate-900 dark:text-slate-100">{user.role}</dd>
              </div>
            </dl>
          </Card.Body>

          <Card.Footer>
            <Button
              variant="ghost"
              fullWidth
              onClick={() => void logout()}
              leftIcon={<LogOut className="size-4" aria-hidden="true" />}
              className="text-rose-600 hover:text-rose-700"
            >
              Sign out
            </Button>
          </Card.Footer>
        </Card>

        <Card>
          <Card.Header>
            <div className="flex items-center justify-between">
              <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                Recent orders
              </h2>
              <Link to="/orders">
                <Button variant="ghost" size="sm">
                  View all
                </Button>
              </Link>
            </div>
          </Card.Header>

          <Card.Body>
            {ordersQuery.isPending && (
              <div className="space-y-3" aria-hidden="true">
                {Array.from({ length: 3 }, (_, index) => (
                  <Skeleton key={index} className="h-14 w-full" />
                ))}
              </div>
            )}

            {ordersQuery.isError && (
              <Alert variant="error" title="We couldn't load your orders">
                <p>{ordersQuery.error.message}</p>
                <Button
                  variant="outline"
                  size="sm"
                  className="mt-3"
                  onClick={() => void ordersQuery.refetch()}
                >
                  Try again
                </Button>
              </Alert>
            )}

            {ordersQuery.data?.items.length === 0 && (
              <EmptyState
                title="No orders yet"
                description="Your purchases will appear here."
                action={
                  <Link to="/products">
                    <Button variant="primary" size="sm">
                      Start shopping
                    </Button>
                  </Link>
                }
              />
            )}

            {ordersQuery.data && ordersQuery.data.items.length > 0 && (
              <ul className="divide-y divide-slate-100 dark:divide-slate-800">
                {ordersQuery.data.items.map((order) => (
                  <li key={order.id} className="flex items-center justify-between gap-4 py-3">
                    <div className="min-w-0">
                      <Link
                        to={`/orders/${order.id}`}
                        className="font-mono text-sm font-medium text-slate-900 hover:underline dark:text-slate-100"
                      >
                        {order.orderNumber}
                      </Link>
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        {formatRelative(order.createdAt)} &middot;{' '}
                        {order.items.length === 1 ? '1 item' : `${order.items.length} items`}
                      </p>
                    </div>
                    <div className="flex shrink-0 items-center gap-3">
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
      </div>
    </div>
  );
}

export default ProfilePage;
