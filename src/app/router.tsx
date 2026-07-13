import { lazy, Suspense } from 'react';
import { createBrowserRouter, Outlet } from 'react-router-dom';
import { AppLayout } from '@/components/layout/AppLayout';
import { ProtectedRoute, GuestOnlyRoute } from '@/components/common/ProtectedRoute';
import { RouteErrorBoundary } from '@/components/common/RouteErrorBoundary';
import { PageSkeleton } from '@/components/common/PageSkeleton';

/**
 * CODE SPLITTING — the single highest-leverage performance change in most React apps.
 *
 * Without it, every user downloads, parses and executes the ENTIRE app before they can
 * see the home page — including the admin dashboard that 99% of them will never open,
 * and the checkout flow they have not reached yet. `React.lazy` + a dynamic `import()`
 * tells the bundler to emit each of these as a separate chunk, fetched only when its
 * route is actually visited.
 *
 * How it works: `import()` returns a promise. `lazy()` wraps it in a component that
 * THROWS that promise while it is pending — which is precisely the signal `<Suspense>`
 * catches to show a fallback. This is the same throw-a-promise mechanism React Query and
 * `use()` rely on; understanding it is what turns Suspense from magic into machinery.
 *
 * Split at ROUTE boundaries first (biggest win, zero UX cost). Splitting deeper — a
 * modal, a chart library, a rich-text editor — pays off only for genuinely heavy,
 * conditionally-rendered code. Splitting a 2KB component adds a network round-trip to
 * save nothing, and that trade-off is exactly what an interviewer is probing.
 *
 * The catch nobody mentions until it bites them in production: a lazy chunk can FAIL to
 * load (the user's session is open across a deploy and the hashed filename no longer
 * exists). That is a render-time throw, which is why every route below sits under an
 * error boundary that offers a reload.
 */

/* Eager: the landing page is the most likely first paint, so bundling it with the shell
   avoids a pointless waterfall of shell -> chunk on the most common entry point. */
import { HomePage } from '@/pages/HomePage';

const CatalogPage = lazy(() =>
  import('@/features/products/pages/CatalogPage').then((m) => ({ default: m.CatalogPage })),
);
const InfiniteCatalogPage = lazy(() =>
  import('@/features/products/pages/InfiniteCatalogPage').then((m) => ({
    default: m.InfiniteCatalogPage,
  })),
);
const ProductDetailPage = lazy(() =>
  import('@/features/products/pages/ProductDetailPage').then((m) => ({
    default: m.ProductDetailPage,
  })),
);
const CartPage = lazy(() =>
  import('@/features/cart/pages/CartPage').then((m) => ({ default: m.CartPage })),
);
const CheckoutPage = lazy(() =>
  import('@/features/checkout/pages/CheckoutPage').then((m) => ({ default: m.CheckoutPage })),
);
const OrdersPage = lazy(() =>
  import('@/features/orders/pages/OrdersPage').then((m) => ({ default: m.OrdersPage })),
);
const OrderDetailPage = lazy(() =>
  import('@/features/orders/pages/OrderDetailPage').then((m) => ({
    default: m.OrderDetailPage,
  })),
);
const LoginPage = lazy(() =>
  import('@/features/auth/pages/LoginPage').then((m) => ({ default: m.LoginPage })),
);
const RegisterPage = lazy(() =>
  import('@/features/auth/pages/RegisterPage').then((m) => ({ default: m.RegisterPage })),
);
const ProfilePage = lazy(() =>
  import('@/features/auth/pages/ProfilePage').then((m) => ({ default: m.ProfilePage })),
);

/* The entire admin area is one chunk. A customer never downloads a byte of it. */
const AdminDashboardPage = lazy(() =>
  import('@/features/admin/pages/AdminDashboardPage').then((m) => ({
    default: m.AdminDashboardPage,
  })),
);
const AdminProductsPage = lazy(() =>
  import('@/features/admin/pages/AdminProductsPage').then((m) => ({
    default: m.AdminProductsPage,
  })),
);
const AdminOrdersPage = lazy(() =>
  import('@/features/admin/pages/AdminOrdersPage').then((m) => ({
    default: m.AdminOrdersPage,
  })),
);

/* The concepts lab is a large, purely educational surface — it must never be part of the
   shopping bundle. */
const ConceptsPage = lazy(() =>
  import('@/pages/ConceptsPage').then((m) => ({ default: m.ConceptsPage })),
);
const NotFoundPage = lazy(() =>
  import('@/pages/NotFoundPage').then((m) => ({ default: m.NotFoundPage })),
);
const ForbiddenPage = lazy(() =>
  import('@/pages/ForbiddenPage').then((m) => ({ default: m.ForbiddenPage })),
);

/**
 * One Suspense boundary wrapping the ROUTE outlet, rather than one per lazy component.
 *
 * Placement is the whole game with Suspense. Put the boundary too high (around the
 * entire app, including the header) and every navigation blanks the chrome — the user
 * loses the nav bar and the cart badge for 200ms and the app feels like it reloaded.
 * Put it here, inside the layout, and the shell stays perfectly stable while only the
 * page content swaps. That is the difference between an app that feels like an SPA and
 * one that feels like a website from 2009.
 */
function SuspenseOutlet() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <Outlet />
    </Suspense>
  );
}

export const router = createBrowserRouter([
  {
    element: <AppLayout />,
    // React Router calls this whenever a loader, action, or render in the subtree throws
    // — including a failed lazy chunk import. Without it the user gets React Router's
    // default (and rather unfriendly) error screen.
    errorElement: <RouteErrorBoundary />,
    children: [
      {
        element: <SuspenseOutlet />,
        children: [
          { index: true, element: <HomePage /> },
          { path: 'products', element: <CatalogPage /> },
          { path: 'products/infinite', element: <InfiniteCatalogPage /> },
          { path: 'products/:slug', element: <ProductDetailPage /> },
          { path: 'cart', element: <CartPage /> },
          { path: 'concepts', element: <ConceptsPage /> },
          { path: 'concepts/:patternId', element: <ConceptsPage /> },

          // Guest-only: an authenticated user landing on /login is bounced back.
          {
            element: <GuestOnlyRoute />,
            children: [
              { path: 'login', element: <LoginPage /> },
              { path: 'register', element: <RegisterPage /> },
            ],
          },

          // Authenticated customers.
          {
            element: <ProtectedRoute />,
            children: [
              { path: 'checkout', element: <CheckoutPage /> },
              { path: 'orders', element: <OrdersPage /> },
              { path: 'orders/:id', element: <OrderDetailPage /> },
              { path: 'profile', element: <ProfilePage /> },
            ],
          },

          // Admins only. Note this is a UX guard — the server enforces the real one.
          {
            element: <ProtectedRoute requireAdmin />,
            children: [
              { path: 'admin', element: <AdminDashboardPage /> },
              { path: 'admin/products', element: <AdminProductsPage /> },
              { path: 'admin/orders', element: <AdminOrdersPage /> },
            ],
          },

          { path: '403', element: <ForbiddenPage /> },
          // The catch-all must be LAST: React Router picks the best match, and a `*`
          // placed earlier would still lose to a more specific route — but keeping it
          // last is what makes the intent readable.
          { path: '*', element: <NotFoundPage /> },
        ],
      },
    ],
  },
]);
