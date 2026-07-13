# ShopSphere API

Express 5 + MySQL 8 backend for the ShopSphere e-commerce learning project. TypeScript, run
directly by Node via `--experimental-strip-types` (no build step, no bundler).

The code is heavily commented **where a senior engineer would ask "why"** — SQL injection,
the N+1 problem, `SELECT ... FOR UPDATE` and the two-shoppers-one-unit race, refresh-token
rotation and reuse detection, the XSS/CSRF storage trade-off, IDOR, soft deletes, and why
money is `DECIMAL` and never `FLOAT`. If you are here to prepare for an interview, the
comments are the point; read `modules/orders/order.service.ts` and
`modules/auth/auth.tokens.ts` first.

## Prerequisites

- **Node 22+** (Node 25 recommended — type stripping must be available)
- **MySQL 8.0+** running locally (8.0 is required: the code uses `COUNT(*) OVER()` window
  functions, `CHECK` constraints and the `JSON` type)

## Setup

```bash
cd server
npm install
cp .env.example .env      # then edit it — see below
npm run db:reset          # creates the database, applies the schema, seeds it
npm run dev               # http://localhost:4000/api
```

`.env` needs a MySQL user that can `CREATE DATABASE`, and two **different** JWT secrets:

```bash
node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"   # run twice
```

## Scripts

| Script             | What it does                                                        |
| ------------------ | ------------------------------------------------------------------- |
| `npm run dev`      | Watch mode, restarts on change                                      |
| `npm start`        | Run once                                                            |
| `npm run db:migrate` | Create the database if absent, apply `src/db/schema.sql` (idempotent) |
| `npm run db:seed`  | Truncate + seed: 8 categories, 65 products, ~150 reviews, 14 users  |
| `npm run db:reset` | `db:migrate` then `db:seed`                                         |

## Demo accounts

| Email                  | Password    | Role     |
| ---------------------- | ----------- | -------- |
| `admin@shopsphere.dev` | `Admin@123` | admin    |
| `user@shopsphere.dev`  | `User@123`  | customer |

The 12 seeded reviewer accounts all use `Demo@123`.

## Auth model, in one paragraph

Login returns a **15-minute access JWT in the JSON body** (the client keeps it in memory —
never in `localStorage`, which any XSS can read) and sets a **7-day refresh token in an
`httpOnly` + `sameSite=strict` cookie** scoped to `/api/auth` (invisible to JavaScript, and
not attachable by a cross-site request). The refresh token is stored **hashed** and is
**rotated on every use**; presenting an already-rotated token is treated as theft and revokes
the whole token family. An expired access token returns `401 TOKEN_EXPIRED` (the client
silently refreshes and retries); an invalid one returns `401 UNAUTHENTICATED` (the client
logs out). That distinction is what makes a refresh interceptor possible.

## Endpoints

All responses use the envelope `{ data, meta? }` on success and
`{ error: { code, message, details? } }` on failure. Base path: `/api`.

| Method   | Path                        | Auth     | Description                                                                    |
| -------- | --------------------------- | -------- | ------------------------------------------------------------------------------ |
| `GET`    | `/health`                   | –        | Liveness probe. Not rate limited.                                               |
| `POST`   | `/auth/register`            | –        | Create an account; returns a session. 409 if the email is taken.                |
| `POST`   | `/auth/login`               | –        | Sign in. Identical error + timing for unknown email vs wrong password.           |
| `POST`   | `/auth/refresh`             | cookie   | Rotate the refresh token, issue a new access token. Reuse ⇒ family revoked.      |
| `POST`   | `/auth/logout`              | cookie   | Revoke the refresh token server-side and clear the cookie. Idempotent.           |
| `GET`    | `/auth/me`                  | user     | The current user, re-read from the database (not from the token's claims).       |
| `GET`    | `/categories`               | –        | All categories with a live `productCount`.                                       |
| `GET`    | `/products`                 | –        | List. `q`, `category`, `minPrice`, `maxPrice`, `minRating`, `inStock`, `sort`, `page`, `pageSize`. Returns `meta`. |
| `GET`    | `/products/:slug`           | –        | One product by slug, with its gallery.                                           |
| `GET`    | `/products/:id/related`     | –        | Up to 4 products from the same category, best rated first.                       |
| `POST`   | `/products`                 | **admin** | Create a product.                                                               |
| `PATCH`  | `/products/:id`             | **admin** | Partially update a product.                                                     |
| `DELETE` | `/products/:id`             | **admin** | Soft delete (`is_active = 0`) — order history still references it.              |
| `GET`    | `/products/:id/reviews`     | –        | Paginated reviews for a product.                                                 |
| `POST`   | `/products/:id/reviews`     | user     | Add a review. One per user per product (409). Recomputes the product's rating.   |
| `POST`   | `/orders`                   | user     | Checkout. Transactional, `FOR UPDATE` stock check, server-computed totals. 409 `OUT_OF_STOCK` names the offending product. |
| `GET`    | `/orders`                   | user     | The caller's own orders, paginated.                                              |
| `GET`    | `/orders/:id`               | user     | One order — the caller's own, or any if admin. Ownership is enforced in the SQL. |
| `PATCH`  | `/orders/:id/status`        | **admin** | Set the order status.                                                           |
| `POST`   | `/uploads/image`            | **admin** | Multipart `image` field. Returns `{ data: { url } }`.                           |
| `GET`    | `/uploads/:filename`        | –        | Static, served with `X-Content-Type-Options: nosniff`.                           |

`sort` is one of `newest` (default), `price_asc`, `price_desc`, `rating_desc`, `title_asc` —
a whitelist, because an SQL identifier cannot be parameterised.

### Error codes

`VALIDATION_ERROR` (422) · `UNAUTHENTICATED` (401) · `TOKEN_EXPIRED` (401) · `FORBIDDEN`
(403) · `NOT_FOUND` (404) · `CONFLICT` (409) · `OUT_OF_STOCK` (409) · `RATE_LIMITED` (429) ·
`PAYLOAD_TOO_LARGE` (413) · `INTERNAL_ERROR` (500)

## Known simplifications

These are deliberate, and each is called out in a comment where it lives:

- **Pagination is OFFSET-based.** `LIMIT 12 OFFSET 100000` makes MySQL walk and discard
  100,000 rows; at real scale you switch to keyset ("where id < last_seen_id") pagination.
  At 65 products, offset is the honest choice.
- **`schema.sql` is not a migration system.** It is idempotent DDL, not a versioned ledger.
  The reset story is "drop and reseed", which stops working the day you have real data.
- **No payment provider.** Orders are created as `pending`; there is no charge, and therefore
  no idempotency key on checkout (which a real payment flow requires).
- **Cancelling an order does not restock it.** Doing that correctly needs a refund flow and a
  guard against double-restocking.
- **Uploads go to local disk.** Fine for one process; a real deployment writes to S3/R2, and
  re-encodes the image (which also strips EXIF GPS data).
