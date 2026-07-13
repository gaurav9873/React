import type { RequestHandler } from 'express';
import jwt from 'jsonwebtoken';
import { env } from '../config/env.ts';
import { AppError } from './errorHandler.ts';
import type { UserRole } from '../types/api.ts';

/** The claims we put in the access token. `sub` is the standard "subject" (the user id). */
export interface AccessTokenClaims {
  sub: number;
  role: UserRole;
}

function isAccessTokenClaims(payload: unknown): payload is AccessTokenClaims {
  if (typeof payload !== 'object' || payload === null) return false;
  const claims = payload as Record<string, unknown>;
  return (
    typeof claims.sub === 'number' && (claims.role === 'admin' || claims.role === 'customer')
  );
}

/**
 * Verifies the `Authorization: Bearer <jwt>` header and attaches `req.user`.
 *
 * THE EXPIRED-VS-INVALID DISTINCTION IS THE WHOLE POINT OF THIS FILE.
 *
 * Both are 401s, but they mean opposite things to the client:
 *
 *   TOKEN_EXPIRED   — "this token was ours, the signature is good, it is simply past its
 *                     15-minute life." The correct client response is to POST /auth/refresh
 *                     (the refresh cookie is still valid for days), get a new access token,
 *                     and *silently retry the original request*. The user notices nothing.
 *
 *   UNAUTHENTICATED — "this token is garbage: bad signature, malformed, or signed with a
 *                     key we do not recognise." Refreshing cannot fix that. The correct
 *                     client response is to clear local auth state and send the user to
 *                     the login page.
 *
 * Collapse them into one code and you get one of two bad outcomes: either the client
 * retries forever on a token that can never be made valid, or it logs the user out every
 * 15 minutes. Short-lived access tokens are only *usable* because this distinction lets
 * the frontend's response interceptor tell "refresh me" apart from "log me out".
 */
export const authenticate: RequestHandler = (req, _res, next) => {
  const header = req.headers.authorization;

  if (!header?.startsWith('Bearer ')) {
    // No token at all is UNAUTHENTICATED, not TOKEN_EXPIRED: there is nothing to refresh
    // *from* in this request's eyes, and the client should treat it as "please log in".
    next(new AppError(401, 'UNAUTHENTICATED', 'Authentication required.'));
    return;
  }

  const token = header.slice('Bearer '.length).trim();

  try {
    const payload = jwt.verify(token, env.JWT_ACCESS_SECRET);

    if (!isAccessTokenClaims(payload)) {
      // A well-signed token with claims we do not recognise means our own signing code
      // changed shape. Refusing is safer than guessing at a user id.
      throw new AppError(401, 'UNAUTHENTICATED', 'Invalid authentication token.');
    }

    req.user = { id: payload.sub, role: payload.role };
    next();
  } catch (error) {
    if (error instanceof jwt.TokenExpiredError) {
      next(new AppError(401, 'TOKEN_EXPIRED', 'Your session has expired.'));
      return;
    }
    if (error instanceof AppError) {
      next(error);
      return;
    }
    // Everything else out of `jwt.verify` (JsonWebTokenError, NotBeforeError, a mangled
    // base64 segment) is an invalid token. Note we do NOT tell the client *why* it is
    // invalid — "bad signature" vs "malformed" is an oracle an attacker can grind against.
    next(new AppError(401, 'UNAUTHENTICATED', 'Invalid authentication token.'));
  }
};

/**
 * Narrowing helper for controllers behind `authenticate`.
 *
 * `req.user` is optional in the type system because a handler *might* not be authenticated.
 * Rather than `req.user!` (which is a lie the compiler can no longer check) every route
 * calls this, which throws if the middleware was accidentally left off the chain — turning
 * a routing mistake into a loud 401 instead of a `Cannot read property id of undefined`.
 */
export function requireUser(req: { user?: { id: number; role: UserRole } }): {
  id: number;
  role: UserRole;
} {
  if (!req.user) {
    throw new AppError(401, 'UNAUTHENTICATED', 'Authentication required.');
  }
  return req.user;
}
