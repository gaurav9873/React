import rateLimit from 'express-rate-limit';
import type { ApiErrorBody } from '../types/api.ts';
import { env } from '../config/env.ts';

const rateLimitedBody: ApiErrorBody = {
  error: {
    code: 'RATE_LIMITED',
    message: 'Too many requests. Please slow down and try again shortly.',
  },
};

/**
 * The strict limiter, mounted on /api/auth.
 *
 * Login is the one endpoint where an attacker gets *unlimited free guesses* at a secret.
 * bcrypt makes each guess expensive for them (see auth.service.ts) but the arithmetic only
 * works if they cannot run millions of them: a credential-stuffing bot with a leaked
 * password list will happily try 10,000 email/password pairs a minute against an
 * unthrottled endpoint. Rate limiting is what converts "expensive per guess" into
 * "infeasible in aggregate".
 *
 * It is also self-defence: bcrypt at cost 12 burns ~250ms of CPU *per attempt*, so an
 * unthrottled /login is a trivially cheap CPU-exhaustion DoS against your own server.
 */
export const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 20,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  // Successful logins should not count against the budget — otherwise a busy office behind
  // one NAT'd IP locks itself out by simply working.
  skipSuccessfulRequests: true,
  message: rateLimitedBody,
  // In development the Vite dev server + React Strict Mode double-fire requests; a strict
  // limit there is pure friction with no security benefit on localhost.
  skip: () => env.isDevelopment,
});

/**
 * The general limiter. A blunt ceiling on any one IP's traffic — it exists to stop a
 * runaway script or a scraper from saturating the connection pool, not to stop a
 * determined attacker (who has more than one IP).
 */
export const apiLimiter = rateLimit({
  windowMs: 60 * 1000,
  limit: 300,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: rateLimitedBody,
  skip: () => env.isDevelopment,
});
