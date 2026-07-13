import type { RequestHandler } from 'express';
import type { UserRole } from '../types/api.ts';
import { AppError } from './errorHandler.ts';

/**
 * Role guard. `router.post('/', authenticate, authorize('admin'), handler)`.
 *
 * WHY THIS EXISTS EVEN THOUGH THE UI ALREADY HIDES THE ADMIN LINKS:
 *
 * Hiding a button is *user experience*. It stops honest users from wandering into a screen
 * that will only frustrate them. It is not security, because the button was never what
 * called the API — the browser was, and the browser is entirely under the caller's control.
 * Anyone can open devtools, read the bundle (your admin routes are *in* it), and:
 *
 *     curl -X DELETE https://api.shopsphere.dev/api/products/42 \
 *          -H "Authorization: Bearer <their own perfectly valid customer token>"
 *
 * There is no browser in that request, so there is no UI check to satisfy. If the server
 * does not check the role, the catalogue is now editable by every registered customer.
 * This is OWASP API1 (Broken Object Level Authorization) and API5 (Broken Function Level
 * Authorization) — consistently the two most exploited API flaws in the wild, and they are
 * both, always, "the client was trusted to enforce a rule".
 *
 * The rule of thumb: **every client-side check is a duplicate of a server-side check.**
 * If it exists only on the client, it does not exist.
 *
 * Note the role is read from `req.user`, which came out of a *signature-verified* JWT —
 * not from a header, a query param, or the request body, any of which the caller writes.
 */
export function authorize(...allowedRoles: UserRole[]): RequestHandler {
  return (req, _res, next) => {
    if (!req.user) {
      // Defensive: means `authenticate` was left out of the chain. 401 (not 403) because
      // we genuinely do not know who this is.
      next(new AppError(401, 'UNAUTHENTICATED', 'Authentication required.'));
      return;
    }

    if (!allowedRoles.includes(req.user.role)) {
      // 403, not 404. The resource exists and we know who you are; you simply may not.
      // (Some APIs return 404 here to avoid confirming the resource exists at all — a
      // reasonable choice for secret resources, overkill for an admin product endpoint.)
      next(new AppError(403, 'FORBIDDEN', 'You do not have permission to perform this action.'));
      return;
    }

    next();
  };
}
