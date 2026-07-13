import cookieParser from 'cookie-parser';
import cors from 'cors';
import express from 'express';
import type { Express } from 'express';
import helmet from 'helmet';
import morgan from 'morgan';
import { env } from './config/env.ts';
import { errorHandler, notFound } from './middleware/errorHandler.ts';
import { apiLimiter, authLimiter } from './middleware/rateLimit.ts';
import { UPLOAD_DIR } from './middleware/upload.ts';
import { authRouter } from './modules/auth/auth.routes.ts';
import { categoryRouter } from './modules/categories/category.routes.ts';
import { orderRouter } from './modules/orders/order.routes.ts';
import { productRouter } from './modules/products/product.routes.ts';
import { uploadRouter } from './modules/uploads/upload.routes.ts';

/*
 * ============================================================================
 * MIDDLEWARE ORDER IS THE PROGRAM.
 * ============================================================================
 *
 * Express middleware is not configuration — it is a pipeline, executed top to bottom, and
 * each layer can inspect, transform, or terminate the request before the next one sees it.
 * Nearly every "why isn't this working?" in an Express app is an ordering bug:
 *
 *   - Security headers must come first, or an error thrown by a later layer produces a
 *     response with no headers on it.
 *   - CORS must precede the routes, or the browser's preflight OPTIONS never gets its
 *     answer and the real request is never sent.
 *   - The body parser must precede any handler that reads `req.body` — otherwise it is
 *     `undefined`, which is the single most-Googled Express bug.
 *   - The rate limiter must precede the expensive work it exists to protect (there is no
 *     point throttling *after* bcrypt has already burned 250ms of CPU).
 *   - 404 and the error handler must come LAST, because "nothing matched" is only knowable
 *     once everything has had its chance, and the error handler must be downstream of every
 *     layer whose errors it is meant to catch.
 */
export function createApp(): Express {
  const app = express();

  // Behind a reverse proxy (nginx, a load balancer, Fly/Heroku), the socket's remote address
  // is the *proxy's*. Without this, express-rate-limit would see every request as coming from
  // one IP and rate-limit the entire internet as a single client, and `secure` cookies would
  // not be recognised as being on HTTPS. `1` = trust exactly one hop; trusting *all* proxies
  // would let a client spoof X-Forwarded-For and dodge the limiter entirely.
  app.set('trust proxy', 1);
  // Do not advertise the framework. Free reconnaissance for anyone scanning for known CVEs.
  app.disable('x-powered-by');

  // 1. Security headers, before anything can respond.
  app.use(
    helmet({
      // The API serves JSON and images, never HTML, so the restrictive default CSP is not
      // load-bearing here — but crossOriginResourcePolicy must be relaxed to `cross-origin`
      // or the browser will refuse to render our /uploads images inside the SPA, which lives
      // on a different origin in development.
      crossOriginResourcePolicy: { policy: 'cross-origin' },
    }),
  );

  // 2. CORS. `credentials: true` + an explicit origin is mandatory for the refresh cookie:
  // the browser will not attach (or accept) a cookie on a cross-origin request unless the
  // server says so — AND the spec forbids `Access-Control-Allow-Origin: *` together with
  // credentials, precisely so that a "just let everything through" config cannot accidentally
  // expose authenticated endpoints to every site on the internet. Hence a real origin, from
  // the environment, per deployment.
  app.use(
    cors({
      origin: env.CLIENT_ORIGIN,
      credentials: true,
    }),
  );

  // 3. Parsers. The size limit is a cheap DoS guard: without it, one request can stream
  // gigabytes into memory before any of our code runs.
  app.use(express.json({ limit: '100kb' }));
  app.use(express.urlencoded({ extended: true, limit: '100kb' }));
  app.use(cookieParser());

  // 4. Logging — dev only. In production this is structured JSON to stdout via a real logger,
  // and it must never log the Authorization header or the refresh cookie.
  if (!env.isProduction) {
    app.use(morgan('dev'));
  }

  // 5. Uploaded files. `nosniff` matters more here than anywhere else in the app: it stops
  // the browser from MIME-sniffing an uploaded file's *contents* and deciding to execute
  // something we said was an image (see the long note in middleware/upload.ts).
  app.use(
    '/uploads',
    express.static(UPLOAD_DIR, {
      setHeaders: (res) => {
        res.setHeader('X-Content-Type-Options', 'nosniff');
        res.setHeader('Content-Disposition', 'inline');
      },
      // Never fall through to the SPA/index for a missing file; a 404 is a 404.
      fallthrough: false,
      maxAge: '7d',
    }),
  );

  // 6. Health check — deliberately *above* the rate limiter, so a load balancer probing every
  // few seconds can never throttle itself out and mark a healthy instance as dead.
  app.get('/api/health', (_req, res) => {
    res.json({ data: { status: 'ok', uptime: process.uptime() } });
  });

  // 7. Rate limiting: the strict limiter on the brute-forceable endpoints, the loose one on
  // everything else. Mounted before the routers so a flood is rejected before it reaches the
  // database or bcrypt.
  app.use('/api/auth', authLimiter);
  app.use('/api', apiLimiter);

  // 8. Routes.
  app.use('/api/auth', authRouter);
  app.use('/api/products', productRouter);
  app.use('/api/categories', categoryRouter);
  app.use('/api/orders', orderRouter);
  app.use('/api/uploads', uploadRouter);

  // 9. Nothing matched -> 404 in the standard envelope (not Express's HTML error page).
  app.use(notFound);

  // 10. LAST. Four-arity, so Express recognises it as the error handler. Anything thrown or
  // `next(err)`-ed anywhere above lands here and leaves as `{ error: { code, message } }`.
  app.use(errorHandler);

  return app;
}
