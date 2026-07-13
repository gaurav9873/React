import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { useAuth } from '@/context/AuthContext';
import { FullPageSpinner } from '@/components/ui/Spinner';

/**
 * Route guards, as a layout route: wrap children with <Route element={<ProtectedRoute/>}>
 * and every nested route inherits the guard. That beats sprinkling an `if (!user) return
 * <Navigate/>` into each page, which is easy to forget on exactly the page that matters.
 *
 * SECURITY NOTE, and interviewers will push on this: THIS IS NOT SECURITY.
 * Everything here runs in the user's browser, where they can edit it. A guard that hides
 * the admin panel is UX — it stops honest users from landing on a page that would just
 * 403. The actual protection is the `authenticate` + `authorize('admin')` middleware on
 * the server, which is the only thing standing between an attacker and the data. If your
 * answer to "how do you protect an admin route" stops at <ProtectedRoute>, that is the
 * wrong answer.
 */
export function ProtectedRoute({ requireAdmin = false }: { requireAdmin?: boolean }) {
  const { isAuthenticated, isAdmin, status } = useAuth();
  const location = useLocation();

  // The critical third state. Auth is not just yes/no — on a hard refresh there is a
  // moment where we are still trading the refresh cookie for an access token and simply
  // do not know yet. Without this branch, `isAuthenticated` is briefly false and we
  // bounce a perfectly logged-in user to /login on every page reload. This is THE most
  // common protected-route bug.
  if (status === 'bootstrapping') {
    return <FullPageSpinner label="Restoring your session…" />;
  }

  if (!isAuthenticated) {
    return (
      /**
       * Two details that separate a real guard from a tutorial one:
       *
       * `replace` — swap the current history entry instead of pushing. Otherwise the
       * user presses Back from /login and lands on the protected page again, which
       * bounces them to /login, which... they are trapped in a loop.
       *
       * `state={{ from }}` — remember where they were going, so after logging in we can
       * send them to the checkout page they actually wanted, not to a generic home page.
       */
      <Navigate to="/login" replace state={{ from: location }} />
    );
  }

  if (requireAdmin && !isAdmin) {
    // Authenticated but not permitted: 403, not 401. Redirecting to /login here would be
    // a UX dead-end — logging in again cannot possibly grant the role they lack.
    return <Navigate to="/403" replace />;
  }

  return <Outlet />;
}

/**
 * The inverse guard, for /login and /register: an already-authenticated user has no
 * business seeing a login form, and letting them log in again while logged in is a
 * reliable way to produce weird token states.
 */
export function GuestOnlyRoute() {
  const { isAuthenticated, status } = useAuth();
  const location = useLocation();

  if (status === 'bootstrapping') {
    return <FullPageSpinner />;
  }

  if (isAuthenticated) {
    const from = (location.state as { from?: Location } | null)?.from?.pathname ?? '/';
    return <Navigate to={from} replace />;
  }

  return <Outlet />;
}
