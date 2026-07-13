import { describe, expect, it } from 'vitest';
import reducer, {
  addItem,
  removeItem,
  setQuantity,
  clearCart,
  selectCartCount,
  selectCartSubtotal,
  selectCartTotals,
  type CartLine,
} from './cartSlice';
import type { Product } from '@/types/api';

/**
 * Reducers are the easiest thing in a React app to test well, and the most valuable —
 * they are pure functions, so a test is just `expect(reducer(state, action))`. No DOM, no
 * mocks, no async. If your business rules live in a reducer, they are testable; if they
 * live scattered across component event handlers, they are not. That is a real argument
 * for the pattern, and a good thing to be able to say out loud in an interview.
 */

const product = (overrides: Partial<Product> = {}): Product => ({
  id: 1,
  sku: 'SKU-1',
  title: 'Aurora Mechanical Keyboard',
  slug: 'aurora-mechanical-keyboard',
  description: 'A keyboard.',
  price: 6500,
  compareAtPrice: null,
  stock: 10,
  imageUrl: 'https://example.test/kb.jpg',
  gallery: [],
  categoryId: 1,
  categoryName: 'Electronics',
  ratingAvg: 4.5,
  ratingCount: 12,
  isActive: true,
  createdAt: '2026-01-01T00:00:00.000Z',
  updatedAt: '2026-01-01T00:00:00.000Z',
  ...overrides,
});

const emptyState = { lines: [] as CartLine[], isOpen: false };

describe('cartSlice', () => {
  it('adds a new product as a line with quantity 1', () => {
    const state = reducer(emptyState, addItem({ product: product() }));

    expect(state.lines).toHaveLength(1);
    expect(state.lines[0]).toMatchObject({ productId: 1, quantity: 1, price: 6500 });
  });

  it('increments the quantity instead of duplicating an existing line', () => {
    let state = reducer(emptyState, addItem({ product: product() }));
    state = reducer(state, addItem({ product: product(), quantity: 2 }));

    expect(state.lines).toHaveLength(1);
    expect(state.lines[0]?.quantity).toBe(3);
  });

  /**
   * The bug this guards against is a real one: without the cap, a user can add 50 of an
   * item with 3 in stock, sail all the way through the checkout form, and only discover
   * the problem when the server rejects the entire order. Failing early, in the cart, is
   * the difference between a clear message and a wasted five minutes.
   */
  it('caps the quantity at the available stock', () => {
    const state = reducer(
      emptyState,
      addItem({ product: product({ stock: 3 }), quantity: 10 }),
    );

    expect(state.lines[0]?.quantity).toBe(3);
  });

  it('caps a later increment at stock too', () => {
    let state = reducer(emptyState, addItem({ product: product({ stock: 3 }) }));
    state = reducer(state, addItem({ product: product({ stock: 3 }), quantity: 99 }));

    expect(state.lines[0]?.quantity).toBe(3);
  });

  it('removes a line', () => {
    let state = reducer(emptyState, addItem({ product: product() }));
    state = reducer(state, removeItem(1));

    expect(state.lines).toHaveLength(0);
  });

  it('treats setting the quantity to zero as a removal', () => {
    let state = reducer(emptyState, addItem({ product: product() }));
    state = reducer(state, setQuantity({ productId: 1, quantity: 0 }));

    // A zero-quantity line rendered in the cart would be a bizarre piece of UI. The
    // reducer is where that invariant belongs — not in the component that happens to
    // call it.
    expect(state.lines).toHaveLength(0);
  });

  it('ignores a quantity change for a product that is not in the cart', () => {
    const state = reducer(emptyState, setQuantity({ productId: 999, quantity: 5 }));
    expect(state.lines).toHaveLength(0);
  });

  it('clears every line', () => {
    let state = reducer(emptyState, addItem({ product: product() }));
    state = reducer(state, addItem({ product: product({ id: 2, sku: 'SKU-2' }) }));
    state = reducer(state, clearCart());

    expect(state.lines).toHaveLength(0);
  });

  /**
   * The immutability check. Redux Toolkit runs reducers inside Immer, so the code LOOKS
   * like it mutates — but the previous state object must come back untouched, because
   * that reference is what React-Redux compares against to decide whether to re-render.
   * If a reducer genuinely mutated, the reference would be identical, `Object.is` would
   * report no change, and the UI would silently fail to update. That is one of the most
   * confusing bugs in React, and this one-line assertion prevents it.
   */
  it('does not mutate the previous state', () => {
    const before = { lines: [] as CartLine[], isOpen: false };
    const after = reducer(before, addItem({ product: product() }));

    expect(before.lines).toHaveLength(0);
    expect(after).not.toBe(before);
    expect(after.lines).not.toBe(before.lines);
  });
});

describe('cart selectors', () => {
  const stateWith = (lines: CartLine[]) => ({ cart: { lines, isOpen: false } });

  const line = (overrides: Partial<CartLine> = {}): CartLine => ({
    productId: 1,
    title: 'Keyboard',
    slug: 'keyboard',
    price: 1000,
    imageUrl: '',
    stock: 10,
    quantity: 1,
    ...overrides,
  });

  it('sums the quantities, not the number of lines', () => {
    const state = stateWith([line({ quantity: 2 }), line({ productId: 2, quantity: 3 })]);
    expect(selectCartCount(state)).toBe(5);
  });

  it('computes the subtotal from price × quantity', () => {
    const state = stateWith([
      line({ price: 20, quantity: 2 }),
      line({ productId: 2, price: 5, quantity: 1 }),
    ]);
    expect(selectCartSubtotal(state)).toBe(45);
  });

  /**
   * Float arithmetic is where money bugs are born: `19.99 * 3` is 59.970000000000006 in
   * IEEE-754, and a total that renders as $59.97 but is stored as 59.970000000000006 will
   * eventually disagree with the DECIMAL column the database keeps. Rounding at the
   * boundary is not cosmetic.
   */
  it('rounds the subtotal to two decimal places', () => {
    const state = stateWith([line({ price: 19.99, quantity: 3 })]);
    expect(selectCartSubtotal(state)).toBe(59.97);
  });

  it('gives free shipping above the threshold and charges a flat rate below it', () => {
    const below = selectCartTotals(stateWith([line({ price: 50, quantity: 1 })]));
    expect(below.shipping).toBe(9.99);

    const above = selectCartTotals(stateWith([line({ price: 150, quantity: 1 })]));
    expect(above.shipping).toBe(0);
  });

  it('does not charge shipping on an empty cart', () => {
    // The edge case a naive `subtotal >= 100 ? 0 : 9.99` gets wrong: an empty cart is not
    // a small order, and $9.99 of shipping on a cart with nothing in it looks broken.
    const totals = selectCartTotals(stateWith([]));
    expect(totals.shipping).toBe(0);
    expect(totals.total).toBe(0);
  });

  it('taxes the goods but not the shipping — matching the server', () => {
    // If the client taxed shipping and the server did not, the user would see one number
    // on the checkout page and be charged another. The rules must mirror exactly.
    const totals = selectCartTotals(stateWith([line({ price: 50, quantity: 1 })]));

    expect(totals.tax).toBe(4); // 8% of 50, NOT of 59.99
    expect(totals.total).toBe(63.99); // 50 + 9.99 + 4
  });

  /**
   * The point of `createSelector`. Called twice with the SAME input reference, it must
   * return the identical object — not merely an equal one. If it returned a new object,
   * `useSelector` (which compares with Object.is) would see a change on every single
   * dispatch anywhere in the app, and every component reading these totals would
   * re-render for no reason. This test is what stops someone "simplifying" the memoized
   * selector into a plain arrow function six months from now.
   */
  it('returns a referentially stable result for unchanged input', () => {
    const state = stateWith([line()]);

    const first = selectCartTotals(state);
    const second = selectCartTotals(state);

    expect(second).toBe(first);
  });
});
