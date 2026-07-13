import { describe, expect, it } from 'vitest';
import { calculateTotals, round2, toCents, FREE_SHIPPING_THRESHOLD } from './pricing';
import { selectCartTotals } from '@/store/cartSlice';
import type { CartLine } from '@/store/cartSlice';

/**
 * These tests exist because of a specific, real defect: the cart and the API each had their
 * own copy of the pricing rules, computed with different arithmetic (floats vs integer
 * cents), and NOTHING asserted that they agreed. They happened to. That is not the same
 * thing as being correct, and it is not a property you can rely on surviving the next edit.
 *
 * The fix was to make both import `shared/pricing.ts`. These tests are what stop someone
 * from quietly un-fixing it — because the failure mode has no symptom until a customer is
 * charged an amount they did not see.
 */

describe('shared pricing rules', () => {
  it('is exact on values that float arithmetic gets wrong', () => {
    // The canonical case. In floats, 19.99 * 3 is 59.970000000000006, and 0.1 + 0.2 is
    // 0.30000000000000004. Working in integer cents makes every intermediate exact, so the
    // total matches the DECIMAL(10,2) the database stores — and the customer's calculator.
    const totals = calculateTotals([{ unitPrice: 19.99, quantity: 3 }]);
    expect(totals.subtotal).toBe(59.97);

    expect(round2(0.1 + 0.2)).toBe(0.3);
    expect(toCents(19.99) * 3).toBe(5997);
  });

  it('charges flat shipping below the threshold and nothing above it', () => {
    expect(calculateTotals([{ unitPrice: 50, quantity: 1 }]).shipping).toBe(9.99);
    expect(calculateTotals([{ unitPrice: 150, quantity: 1 }]).shipping).toBe(0);

    // Exactly AT the threshold is free — `>=`, not `>`. Off-by-one on a boundary a customer
    // can see ("spend $100 for free shipping") is the sort of bug that generates tickets.
    expect(
      calculateTotals([{ unitPrice: FREE_SHIPPING_THRESHOLD, quantity: 1 }]).shipping,
    ).toBe(0);
  });

  it('does not charge shipping on an empty cart', () => {
    const totals = calculateTotals([]);
    expect(totals).toEqual({ subtotal: 0, shipping: 0, tax: 0, total: 0 });
  });

  it('taxes goods but not shipping', () => {
    const totals = calculateTotals([{ unitPrice: 50, quantity: 1 }]);

    expect(totals.tax).toBe(4); // 8% of 50 — NOT of 59.99
    expect(totals.total).toBe(63.99); // 50 + 9.99 + 4
  });
});

describe('the cart agrees with the server', () => {
  const line = (price: number, quantity: number): CartLine => ({
    productId: 1,
    title: 'x',
    slug: 'x',
    price,
    imageUrl: '',
    stock: 99,
    quantity,
  });

  /**
   * THE REGRESSION TEST FOR THE WHOLE CLASS OF BUG.
   *
   * `selectCartTotals` is what the checkout page shows the customer. `calculateTotals` is
   * what the server uses to decide what to charge them. If those two ever disagree by a
   * single cent, this fails.
   *
   * The awkward-on-purpose fixtures are the point: prices chosen so that float arithmetic
   * and integer-cent arithmetic give different answers. A test with prices like 10 and 20
   * would pass against the broken implementation too, and would have caught nothing.
   */
  it.each([
    { name: 'repeating-decimal prices', lines: [line(19.99, 3), line(0.1, 3)] },
    { name: 'just below free shipping', lines: [line(33.33, 3)] },
    { name: 'just above free shipping', lines: [line(33.34, 3)] },
    { name: 'a long cart', lines: Array.from({ length: 17 }, (_, i) => line(4.99 + i * 0.01, 2)) },
    { name: 'an empty cart', lines: [] },
  ])('produces the server total for $name', ({ lines }) => {
    const fromCart = selectCartTotals({ cart: { lines, isOpen: false } });
    const fromServer = calculateTotals(
      lines.map((l) => ({ unitPrice: l.price, quantity: l.quantity })),
    );

    expect(fromCart.subtotal).toBe(fromServer.subtotal);
    expect(fromCart.shipping).toBe(fromServer.shipping);
    expect(fromCart.tax).toBe(fromServer.tax);
    expect(fromCart.total).toBe(fromServer.total);
  });
});
