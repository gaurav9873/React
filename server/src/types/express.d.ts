import type { UserRole } from './api.ts';

/**
 * The identity we hang off the request once `authenticate` has *verified* the access
 * token's signature. Deliberately minimal: it carries only fields that came out of a
 * token we signed ourselves, so no downstream code can be tricked into trusting a
 * client-supplied `role`. Privilege always derives from the signature, never the body.
 */
export interface AuthUser {
  id: number;
  role: UserRole;
}

declare global {
  namespace Express {
    interface Request {
      /** Set by `authenticate`. Optional by design: handlers must prove they ran it. */
      user?: AuthUser;
    }
  }
}
