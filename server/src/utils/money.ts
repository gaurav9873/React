/**
 * Money arithmetic — re-exported from the SHARED pricing module at the repo root, which the
 * React app imports too.
 *
 * This file used to hold its own copy of the constants and the arithmetic, and
 * `src/store/cartSlice.ts` held another. The two agreed on every value anyone happened to
 * test, and disagreed in METHOD (integer cents here, floats there) — a duplicated business
 * rule that looked correct, passed CI, and was one edit away from showing the customer one
 * total and charging them another.
 *
 * The seam this file preserves is deliberate, though: the SERVER still owns pricing
 * AUTHORITY. It calls `calculateTotals` with unit prices re-read from the `products` table
 * inside the locked checkout transaction — never with anything the client sent. The client
 * calls the same function to render an *estimate*. Shared code is not shared authority, and
 * confusing the two is how you end up with an API that accepts a `total` from the browser.
 */
export {
  calculateTotals,
  toCents,
  fromCents,
  round2,
  FREE_SHIPPING_THRESHOLD,
  FLAT_SHIPPING_RATE,
  TAX_RATE,
} from '../../../shared/pricing.ts';

export type { OrderTotals, PriceableLine } from '../../../shared/pricing.ts';
