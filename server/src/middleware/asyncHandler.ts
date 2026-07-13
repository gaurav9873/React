import type { NextFunction, Request, RequestHandler, Response } from 'express';

/**
 * Wraps an async handler so a rejected promise reaches the error middleware.
 *
 * In Express 4 this wrapper was mandatory. Express 4's router called your handler and
 * ignored the promise it returned, so a `throw` inside an `async` function became an
 * unhandled rejection: the client's request hung until it timed out, and nothing was
 * logged. Everyone shipped this five-line helper (or `express-async-errors`).
 *
 * Express 5 fixed it — it awaits the returned promise and forwards rejections to `next`.
 * So why keep it?
 *   1. Explicitness. `asyncHandler(fn)` at the route says "this handler's failures are
 *      routed" without the reader needing to know the major version's semantics.
 *   2. Portability. This code is read by people who will next work in an Express 4 or a
 *      Fastify codebase; the habit is worth more than the five lines it costs.
 *   3. It is a genuinely useful place to hang cross-cutting concerns later (tracing spans,
 *      per-request timing) without touching every route.
 * It is a no-op in Express 5 — that is fine. Belt and braces on the error path is cheap.
 */
export function asyncHandler(
  fn: (req: Request, res: Response, next: NextFunction) => Promise<unknown>,
): RequestHandler {
  return (req, res, next) => {
    // Not `await`ed: the middleware itself stays synchronous and hands the promise's
    // failure to `next`, which is exactly what Express wants.
    void Promise.resolve(fn(req, res, next)).catch(next);
  };
}
