import type { Middleware } from '@reduxjs/toolkit';
import type { CartLine } from './cartSlice';

const STORAGE_KEY = 'shopsphere.cart.v1';

/**
 * Why hand-roll persistence instead of reaching for redux-persist?
 *
 * Because the whole job is 30 lines, and the library's rehydration lifecycle (PERSIST /
 * REHYDRATE actions, a PersistGate that blocks the first paint, non-serializable-check
 * exemptions) is real complexity to carry for exactly one slice. "Add a library" is not
 * automatically the senior answer — knowing what the library actually buys you is.
 *
 * Note the `v1` in the key. Ship a cart shape change without versioning it and every
 * returning user rehydrates yesterday's shape into today's reducer. A version suffix
 * means old data is simply not found, and the cart starts empty — an acceptable failure
 * instead of a crash on `line.price.toFixed()` of undefined.
 */

export function loadCartLines(): CartLine[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];

    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];

    // Never trust localStorage. The user can edit it, an old build could have written a
    // different shape, and a browser extension can corrupt it. Validate before it reaches
    // the reducer, or a malformed entry becomes a white-screen crash on next boot.
    return parsed.filter(isCartLine);
  } catch {
    // Private-browsing Safari throws on localStorage access; a quota-exceeded write can
    // leave truncated JSON. Either way, an unreadable cart must not stop the app booting.
    return [];
  }
}

function isCartLine(value: unknown): value is CartLine {
  if (typeof value !== 'object' || value === null) return false;
  const line = value as Record<string, unknown>;
  return (
    typeof line.productId === 'number' &&
    typeof line.title === 'string' &&
    typeof line.slug === 'string' &&
    typeof line.price === 'number' &&
    typeof line.imageUrl === 'string' &&
    typeof line.stock === 'number' &&
    typeof line.quantity === 'number' &&
    line.quantity > 0
  );
}

/**
 * Persist the cart after any action that could have changed it.
 *
 * A middleware — rather than a `useEffect` in a component — because persistence is a
 * property of the STORE, not of any component's lifecycle. Doing it in an effect means
 * the cart silently stops saving the moment that component unmounts, and it fires on
 * renders that changed nothing.
 *
 * The write is throttled with a microtask-ish guard: `setQuantity` fires on every click
 * of the stepper, and localStorage writes are synchronous and block the main thread.
 */
let pendingWrite: number | null = null;

export const cartPersistenceMiddleware: Middleware = (store) => (next) => (action) => {
  const result = next(action);

  const type = (action as { type?: string }).type;
  if (typeof type === 'string' && type.startsWith('cart/')) {
    if (pendingWrite !== null) clearTimeout(pendingWrite);
    pendingWrite = window.setTimeout(() => {
      try {
        const state = store.getState() as { cart: { lines: CartLine[] } };
        localStorage.setItem(STORAGE_KEY, JSON.stringify(state.cart.lines));
      } catch {
        // Quota exceeded or storage disabled. A cart that fails to persist is a
        // degraded experience, not a broken app — so swallow it rather than crash.
      }
      pendingWrite = null;
    }, 300);
  }

  return result;
};
