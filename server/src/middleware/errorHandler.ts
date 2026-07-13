import type { ErrorRequestHandler, RequestHandler } from 'express';
import { ZodError } from 'zod';
// jsonwebtoken is CommonJS, and Node's ESM loader cannot statically detect its named exports
// (they are attached to `module.exports` at runtime). `import { TokenExpiredError }` therefore
// throws at *load* time — a class of breakage that only appears when the code actually runs,
// which is why the default import + property access is the portable form here.
import jwt from 'jsonwebtoken';
import type { ApiErrorBody, ApiErrorCode } from '../types/api.ts';
import { env } from '../config/env.ts';

/**
 * The one error type the application throws on purpose.
 *
 * It carries the HTTP status *and* the machine-readable `ApiErrorCode` the frontend
 * branches on, so a service can say `throw new AppError(404, 'NOT_FOUND', 'Product not
 * found')` and be done — no `res` in the service layer, no half-written responses, and
 * one place (below) that decides what the wire format looks like.
 */
export class AppError extends Error {
  readonly statusCode: number;
  readonly code: ApiErrorCode;
  readonly details?: Record<string, string[]>;

  constructor(
    statusCode: number,
    code: ApiErrorCode,
    message: string,
    details?: Record<string, string[]>,
  ) {
    super(message);
    this.name = 'AppError';
    this.statusCode = statusCode;
    this.code = code;
    this.details = details;
    // Without this the stack starts inside the Error constructor and points at this file
    // on every single error, which makes production logs useless.
    Error.captureStackTrace(this, AppError);
  }
}

/** Anything that reached the handler unrecognised. Narrowed, never `any`. */
interface MysqlError {
  code: string;
  sqlMessage?: string;
}

/**
 * Express's own middleware (the body parser, `express.static`) throws `http-errors` objects,
 * which carry a numeric `status` and nothing else we recognise. Without this narrowing, a
 * 413 from the JSON size limit or a 404 from a missing upload would fall through to the
 * catch-all and be reported to the client as a 500 — an honest-looking server bug that is
 * really just a client mistake, and one that would page whoever is watching the 5xx rate.
 */
interface HttpError {
  status: number;
  message: string;
}

function isHttpError(error: unknown): error is HttpError {
  return (
    error instanceof Error &&
    'status' in error &&
    typeof (error as { status: unknown }).status === 'number'
  );
}

const HTTP_STATUS_TO_CODE: Record<number, ApiErrorCode> = {
  400: 'VALIDATION_ERROR',
  401: 'UNAUTHENTICATED',
  403: 'FORBIDDEN',
  404: 'NOT_FOUND',
  409: 'CONFLICT',
  413: 'PAYLOAD_TOO_LARGE',
  429: 'RATE_LIMITED',
};

function isMysqlError(error: unknown): error is MysqlError {
  const code: unknown =
    typeof error === 'object' && error !== null && 'code' in error
      ? (error as { code: unknown }).code
      : undefined;
  // A bare `typeof code === 'string'` is too loose: Node's own filesystem errors carry a
  // string `code` too ('ENOENT'), so a missing static file would be misread as a database
  // error and reported as a 500. MySQL's driver codes are all `ER_`-prefixed.
  return typeof code === 'string' && code.startsWith('ER_');
}

/**
 * Turns a ZodError into `details: { fieldName: ["message"] }` — exactly the shape the
 * frontend's form components consume, so a 422 can be rendered inline under each input
 * without any client-side remapping.
 */
function zodDetails(error: ZodError): Record<string, string[]> {
  const details: Record<string, string[]> = {};
  for (const issue of error.issues) {
    // Drop the leading source segment ("body"/"query") so the key matches the form field.
    const path = issue.path.filter((segment) => segment !== 'body' && segment !== 'query');
    const key = path.join('.') || '_';
    (details[key] ??= []).push(issue.message);
  }
  return details;
}

/** Nothing matched the router. Must come *before* the error handler in app.ts. */
export const notFound: RequestHandler = (req, _res, next) => {
  next(new AppError(404, 'NOT_FOUND', `Cannot ${req.method} ${req.path}`));
};

/**
 * The central error middleware. Express identifies it by its **four** parameters — drop
 * `next` and it silently becomes a normal middleware that never sees an error. This is
 * why `_next` is present and unused.
 */
export const errorHandler: ErrorRequestHandler = (error: unknown, _req, res, _next) => {
  let statusCode = 500;
  let code: ApiErrorCode = 'INTERNAL_ERROR';
  let message = 'Something went wrong. Please try again.';
  let details: Record<string, string[]> | undefined;

  if (error instanceof AppError) {
    statusCode = error.statusCode;
    code = error.code;
    message = error.message;
    details = error.details;
  } else if (error instanceof ZodError) {
    // 422, not 400: the request was syntactically fine JSON, it just failed the rules.
    statusCode = 422;
    code = 'VALIDATION_ERROR';
    message = 'The submitted data is invalid.';
    details = zodDetails(error);
  } else if (error instanceof jwt.TokenExpiredError) {
    // Ordered before JsonWebTokenError — TokenExpiredError extends it, so the general
    // case would swallow the specific one and the client would log users out instead of
    // silently refreshing. (See authenticate.ts for why the distinction matters.)
    statusCode = 401;
    code = 'TOKEN_EXPIRED';
    message = 'Your session has expired.';
  } else if (error instanceof jwt.JsonWebTokenError) {
    statusCode = 401;
    code = 'UNAUTHENTICATED';
    message = 'Invalid authentication token.';
  } else if (isMulterLimitError(error)) {
    statusCode = 413;
    code = 'PAYLOAD_TOO_LARGE';
    message = 'The uploaded file is too large.';
  } else if (isMysqlError(error)) {
    if (error.code === 'ER_DUP_ENTRY') {
      // The UNIQUE index fired. This is not a bug — it is the database winning a race
      // that the application's "check then insert" could not (two concurrent registrations
      // with the same email both pass the check; only one survives the index). Mapping it
      // to 409 turns the race into a correct, boring user-facing message.
      statusCode = 409;
      code = 'CONFLICT';
      message = 'That record already exists.';
    } else if (error.code === 'ER_NO_REFERENCED_ROW_2' || error.code === 'ER_NO_REFERENCED_ROW') {
      statusCode = 422;
      code = 'VALIDATION_ERROR';
      message = 'A referenced record does not exist.';
    }
  } else if (isHttpError(error) && HTTP_STATUS_TO_CODE[error.status]) {
    // Express's own errors: the body parser's 413 and 400, `express.static`'s 404.
    statusCode = error.status;
    code = HTTP_STATUS_TO_CODE[error.status] ?? 'INTERNAL_ERROR';
    message =
      statusCode === 413
        ? 'The request body is too large.'
        : statusCode === 400
          ? 'The request body could not be parsed.'
          : statusCode === 404
            ? 'Not found.'
            : error.message;
  }

  // Log the *full* error server-side — this is where the stack belongs.
  if (statusCode >= 500) {
    console.error('[error]', error);
  }

  const body: ApiErrorBody = { error: { code, message, ...(details ? { details } : {}) } };

  // WHY THE STACK NEVER CROSSES THE WIRE IN PRODUCTION:
  // A stack trace hands an attacker a free map of the system — absolute filesystem paths
  // (username, deploy layout), the framework and library versions in play (which CVEs to
  // try), internal module names, and often fragments of the failing SQL or of the values
  // being processed. Information disclosure of this kind is its own OWASP category
  // precisely because it is the reconnaissance step that makes the *next* exploit cheap.
  // In development it is the fastest debugging tool there is, so we gate it on NODE_ENV
  // rather than deleting it.
  if (!env.isProduction && error instanceof Error) {
    (body.error as { stack?: string }).stack = error.stack;
  }

  res.status(statusCode).json(body);
};

function isMulterLimitError(error: unknown): boolean {
  return (
    error instanceof Error &&
    error.name === 'MulterError' &&
    'code' in error &&
    (error as { code: unknown }).code === 'LIMIT_FILE_SIZE'
  );
}
