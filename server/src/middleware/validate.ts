import type { Request, RequestHandler } from 'express';
import type { ZodType } from 'zod';

interface ValidationSchemas {
  body?: ZodType;
  query?: ZodType;
  params?: ZodType;
}

/**
 * Validation middleware factory. The schemas do double duty: they reject bad input *and*
 * they **coerce** it, so everything downstream deals in real types.
 *
 * This matters more than it looks. HTTP has no types: `?page=2&inStock=true` arrives as
 * the strings `"2"` and `"true"`. Without coercion, `page - 1` is `"2" - 1` (which happens
 * to work, until it doesn't) and `if (inStock)` is true for the string `"false"` — a bug
 * that has shipped in every codebase that skips this step. So we replace `req.query` with
 * the *parsed* object: by the time a controller reads it, `page` is a number and `inStock`
 * is a boolean, guaranteed by the type system and by a runtime check.
 *
 * It is also the security boundary: nothing reaches a service that has not been through a
 * schema, so a service can trust the shape of what it is given (mass-assignment is
 * impossible when the schema whitelists the fields it strips down to).
 */
export function validate(schemas: ValidationSchemas): RequestHandler {
  return (req, _res, next) => {
    try {
      if (schemas.params) {
        assign(req, 'params', schemas.params.parse(req.params));
      }
      if (schemas.query) {
        assign(req, 'query', schemas.query.parse(req.query));
      }
      if (schemas.body) {
        assign(req, 'body', schemas.body.parse(req.body));
      }
      next();
    } catch (error) {
      // ZodError -> 422 + field details, handled centrally in errorHandler.ts.
      next(error);
    }
  };
}

/**
 * In Express 5, `req.query` is a lazily-evaluated **getter** on the request prototype with
 * no setter — a plain `req.query = parsed` throws `TypeError: Cannot set property query`
 * in strict mode (this is one of the sharper Express 4 -> 5 migration edges). Redefining
 * the property as a plain value is the supported way to overwrite it.
 */
function assign(req: Request, key: 'body' | 'query' | 'params', value: unknown): void {
  Object.defineProperty(req, key, {
    value,
    writable: true,
    configurable: true,
    enumerable: true,
  });
}

/* --------------------------------------------------------------------------
 * Typed accessors.
 *
 * `validate` has already guaranteed the shape at runtime, but Express's own types still
 * describe `req.query` as `ParsedQs` (all strings). These three helpers are the single,
 * *named* place where we assert what we just proved, instead of scattering casts through
 * the controllers where nobody can audit them.
 * ----------------------------------------------------------------------- */

export function getBody<T>(req: Request): T {
  return req.body as T;
}

export function getQuery<T>(req: Request): T {
  return req.query as unknown as T;
}

export function getParams<T>(req: Request): T {
  return req.params as unknown as T;
}
