/**
 * THE SINGLE SOURCE OF TRUTH FOR MONEY.
 *
 * This module is imported by BOTH the React app (`src/store/cartSlice.ts`, to display an
 * estimate) and the Express API (`server/src/utils/money.ts`, to compute the amount that is
 * actually charged). That is the entire point of it existing.
 *
 * ── Why this file exists ─────────────────────────────────────────────────────
 *
 * It did not, at first. The client had its own `FREE_SHIPPING_THRESHOLD`, its own
 * `TAX_RATE` and its own `round2`, and the server had a separate set — and, worse, the two
 * used DIFFERENT ALGORITHMS: the client summed floats and rounded at the end, the server
 * worked in integer cents throughout. They agreed on every value anyone happened to test,
 * which is the most dangerous state a duplicated rule can be in: correct-looking, green in
 * CI, and one edit away from displaying one total and charging another.
 *
 * That failure would surface at the payment step, to a real customer, with real money. It
 * is the kind of bug that never shows up as a crash — only as a support ticket that says
 * "the site said $59.97 and you took $64.77."
 *
 * ── Why integer cents ────────────────────────────────────────────────────────
 *
 * `0.1 + 0.2 === 0.30000000000000004` is not a party trick, it is a billing bug. IEEE-754
 * binary floats cannot represent most decimal fractions exactly, so `19.99 * 3` is
 * 59.970000000000006 — which rounds differently depending on where in the sum you round,
 * and disagrees with the DECIMAL(10,2) column the database stores.
 *
 * Working in the smallest currency unit (cents) makes every intermediate value an exact
 * integer. We convert back to a 2-dp number only at the boundary, once. This is why every
 * serious payment system — Stripe, PayPal, every bank ledger ever written — quotes amounts
 * in minor units, and "how do you represent money in JavaScript?" is a real interview
 * question with exactly one right answer.
 *
 * ── The trust boundary ───────────────────────────────────────────────────────
 *
 * Sharing this code does NOT mean the client is trusted with money. The client calls it to
 * render an estimate; the server calls it with prices it re-read from the database inside
 * the checkout transaction, and the server's answer is the only one that can charge a card.
 * Shared *code* is not shared *authority* — and confusing the two is how you end up with an
 * API that accepts a `total` from the browser.
 */

/** Free shipping at or above this order value. */
export const FREE_SHIPPING_THRESHOLD = 100;

/** Flat rate below the free-shipping threshold. */
export const FLAT_SHIPPING_RATE = 9.99;

/** Applied to goods only, NOT to shipping. A policy choice — but a stated one. */
export const TAX_RATE = 0.08;

const CENTS_PER_UNIT = 100;

export function toCents(amount: number): number {
  return Math.round(amount * CENTS_PER_UNIT);
}

export function fromCents(cents: number): number {
  return cents / CENTS_PER_UNIT;
}

/** Rounds to 2 dp at the JSON/display boundary. Half-up, matching the DECIMAL column. */
export function round2(amount: number): number {
  return Math.round(amount * CENTS_PER_UNIT) / CENTS_PER_UNIT;
}

export interface PriceableLine {
  unitPrice: number;
  quantity: number;
}

export interface OrderTotals {
  subtotal: number;
  shipping: number;
  tax: number;
  total: number;
}

/**
 * The one function that decides what an order costs.
 *
 * Every intermediate is an integer number of cents; the conversion back to a decimal
 * happens once, at the return. Round in the middle instead and the errors compound —
 * a 40-line cart can drift by a cent, which is exactly enough for a customer to notice and
 * for your ledger to fail to reconcile.
 */
export function calculateTotals(lines: ReadonlyArray<PriceableLine>): OrderTotals {
  const subtotalCents = lines.reduce(
    (sum, line) => sum + toCents(line.unitPrice) * line.quantity,
    0,
  );

  // An empty cart is not a small order. Without the zero check, a cart with nothing in it
  // shows $9.99 of shipping, which looks broken — and is the edge case a naive
  // `subtotal >= 100 ? 0 : 9.99` gets wrong every time.
  const shippingCents =
    subtotalCents === 0 || subtotalCents >= toCents(FREE_SHIPPING_THRESHOLD)
      ? 0
      : toCents(FLAT_SHIPPING_RATE);

  const taxCents = Math.round(subtotalCents * TAX_RATE);

  return {
    subtotal: fromCents(subtotalCents),
    shipping: fromCents(shippingCents),
    tax: fromCents(taxCents),
    total: fromCents(subtotalCents + shippingCents + taxCents),
  };
}
