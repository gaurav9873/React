import { useEffect } from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import { Header } from './Header';
import { Footer } from './Footer';
import { CartDrawer } from '@/features/cart/components/CartDrawer';
import { ErrorBoundary } from '@/components/common/ErrorBoundary';
import { Alert } from '@/components/ui';

export function AppLayout() {
  const location = useLocation();

  /**
   * ROUTE-CHANGE ANNOUNCEMENT + SCROLL RESTORATION.
   *
   * In a multi-page site the browser handles both for free. In an SPA nothing navigates
   * — we just swap the DOM — so both have to be re-implemented, and both are routinely
   * forgotten:
   *
   *  1. Scroll: without this, clicking a product on page 3 of the catalogue opens the
   *     product page already scrolled halfway down.
   *  2. Focus: a screen-reader user's focus stays on the link they just clicked, inside
   *     a nav that no longer describes the page. They get no signal that anything
   *     happened. Moving focus to the <main> heading region is what tells them the page
   *     changed — the SPA equivalent of the browser's automatic focus reset.
   */
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'instant' });

    const main = document.getElementById('main-content');
    // tabIndex -1 makes a non-interactive element programmatically focusable without
    // adding it to the tab order.
    main?.focus({ preventScroll: true });
  }, [location.pathname]);

  return (
    <div className="flex min-h-screen flex-col">
      <Header />

      {/**
       * The page-level error boundary. `resetKeys` on the pathname means that if a page
       * crashes, NAVIGATING AWAY clears the error — otherwise the boundary stays latched
       * and the user sees the crash screen forever, on every route, until a hard reload.
       */}
      <ErrorBoundary
        resetKeys={[location.pathname]}
        onError={(error) => {
          // In production this is the Sentry/Datadog call. Logging it here keeps the
          // reporting seam visible instead of pretending errors never happen.
          if (import.meta.env.PROD) {
            console.error('[reportable]', error.message);
          }
        }}
        fallback={(error, reset) => (
          <main id="main-content" tabIndex={-1} className="mx-auto max-w-2xl px-4 py-16">
            <Alert variant="error" title="This page hit an unexpected error">
              <p className="mb-4">{error.message}</p>
              <button
                type="button"
                onClick={reset}
                className="rounded-lg bg-rose-600 px-4 py-2 text-sm font-medium text-white transition hover:bg-rose-700"
              >
                Try again
              </button>
            </Alert>
          </main>
        )}
      >
        <main id="main-content" tabIndex={-1} className="flex-1 outline-none">
          <Outlet />
        </main>
      </ErrorBoundary>

      <Footer />

      {/* Mounted once at the layout level so the cart survives navigation. */}
      <CartDrawer />
    </div>
  );
}
