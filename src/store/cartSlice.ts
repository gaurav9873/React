import { createSlice, createSelector, type PayloadAction } from '@reduxjs/toolkit';
import { calculateTotals } from '@shared/pricing';
import type { Product } from '@/types/api';

/**
 * The cart is CLIENT state: it belongs to the browser until checkout turns it into a
 * server-owned Order. That is why it lives in Redux and not in React Query.
 *
 * Why Redux and not Context for this? Context has no built-in way to subscribe to a
 * *slice* of its value — every consumer re-renders when any part of the value changes.
 * The cart is read by the header badge, the drawer, the cart page and every product
 * card. With Context, adding an item re-renders all of them. With Redux + `useSelector`,
 * each component subscribes to exactly the derived value it reads, and React-Redux
 * bails out of the re-render when that value is referentially equal to last time.
 */

export interface CartLine {
  productId: number;
  title: string;
  slug: string;
  price: number;
  imageUrl: string;
  stock: number;
  quantity: number;
}

interface CartState {
  lines: CartLine[];
  /** Drawer visibility lives here so "add to cart" can open the drawer in one dispatch. */
  isOpen: boolean;
}

const initialState: CartState = {
  lines: [],
  isOpen: false,
};

const cartSlice = createSlice({
  name: 'cart',
  initialState,
  reducers: {
    /**
     * Note the direct mutation. Redux Toolkit runs every reducer inside Immer, which
     * hands you a *draft proxy* and records your mutations as a patch set, then produces
     * a brand-new immutable state from them. So this IS still immutable updating — the
     * store never sees the object you mutated. This is the single biggest source of
     * "wait, aren't reducers supposed to be pure?" confusion in interviews: the reducer
     * is pure, Immer just gives it an ergonomic API. The one rule: never BOTH mutate the
     * draft AND return a value.
     */
    addItem(state, action: PayloadAction<{ product: Product; quantity?: number }>) {
      const { product, quantity = 1 } = action.payload;
      const existing = state.lines.find((line) => line.productId === product.id);

      if (existing) {
        // Cap at available stock rather than silently letting the user over-order and
        // discovering it only at checkout, where the server will reject the whole order.
        existing.quantity = Math.min(existing.quantity + quantity, product.stock);
        return;
      }

      state.lines.push({
        productId: product.id,
        title: product.title,
        slug: product.slug,
        price: product.price,
        imageUrl: product.imageUrl,
        stock: product.stock,
        quantity: Math.min(quantity, product.stock),
      });
    },

    removeItem(state, action: PayloadAction<number>) {
      state.lines = state.lines.filter((line) => line.productId !== action.payload);
    },

    setQuantity(state, action: PayloadAction<{ productId: number; quantity: number }>) {
      const line = state.lines.find((l) => l.productId === action.payload.productId);
      if (!line) return;

      if (action.payload.quantity <= 0) {
        state.lines = state.lines.filter((l) => l.productId !== action.payload.productId);
        return;
      }
      line.quantity = Math.min(action.payload.quantity, line.stock);
    },

    clearCart(state) {
      state.lines = [];
    },

    openCart(state) {
      state.isOpen = true;
    },
    closeCart(state) {
      state.isOpen = false;
    },
  },
});

export const { addItem, removeItem, setQuantity, clearCart, openCart, closeCart } =
  cartSlice.actions;

export default cartSlice.reducer;

/* ------------------------------------------------------------------ */
/* Selectors                                                           */
/* ------------------------------------------------------------------ */

/**
 * Selectors are the read-side API of the store. Components import these instead of
 * reaching into `state.cart.lines` themselves — so if the shape changes, one file
 * changes, not fifty.
 */
interface RootStateShape {
  cart: CartState;
}

export const selectCartLines = (state: RootStateShape) => state.cart.lines;
export const selectCartIsOpen = (state: RootStateShape) => state.cart.isOpen;

/**
 * `createSelector` memoizes on its INPUTS. `selectCartCount` recomputes the reduce only
 * when `lines` is a new reference — not on every store update from an unrelated slice.
 *
 * It matters even more for selectors that return an OBJECT or ARRAY. A plain selector
 * like `state => state.cart.lines.map(...)` returns a brand-new array every call, and
 * `useSelector` compares with `Object.is` — so a new reference every time means a
 * re-render on EVERY dispatch anywhere in the app, even one that never touched the cart.
 * That is one of the most-asked "why is my component re-rendering" questions, and
 * memoizing the selector is the answer.
 */
export const selectCartCount = createSelector([selectCartLines], (lines) =>
  lines.reduce((sum, line) => sum + line.quantity, 0),
);

export const selectCartSubtotal = createSelector(
  [selectCartLines],
  (lines) =>
    calculateTotals(
      lines.map((line) => ({ unitPrice: line.price, quantity: line.quantity })),
    ).subtotal,
);

/**
 * The cart's totals come from `shared/pricing.ts` — the SAME module the server uses to
 * decide what to actually charge. That is not a convenience, it is the fix for a real
 * defect that lived here:
 *
 * This file previously re-declared its own `FREE_SHIPPING_THRESHOLD`, `TAX_RATE` and
 * `round2`, and summed the line totals in FLOATS, while the server summed the identical
 * order in INTEGER CENTS. Two implementations of one business rule, agreeing on every
 * value anyone happened to test — which is the most dangerous state a duplicated rule can
 * be in. Nothing crashes. CI is green. And the first person to change the tax rate in one
 * file and not the other ships a shop that DISPLAYS one total and CHARGES another, at the
 * payment step, to a real customer.
 *
 * ── But sharing the code does not share the AUTHORITY ────────────────────────
 *
 * These numbers remain DISPLAY-ONLY. The server recomputes every total from unit prices it
 * re-reads out of the `products` table inside the locked checkout transaction, and the
 * amount charged is the server's answer, never this one. The client tells the server what
 * it WANTS (product ids and quantities); the server decides what that COSTS. Anything a
 * client asserts about money is an attacker-chosen number, and `curl` does not care what
 * our React form allows.
 *
 * So: same function, same rules, same arithmetic — and still zero trust. Those are
 * independent properties, and an interviewer asking "if the client can compute the total,
 * why does the server bother?" is checking whether you know that.
 */
export const selectCartTotals = createSelector(
  [selectCartLines, selectCartCount],
  (lines, count) => {
    const totals = calculateTotals(
      lines.map((line) => ({ unitPrice: line.price, quantity: line.quantity })),
    );
    return { ...totals, count };
  },
);

/** Curried so a component can ask about one product without subscribing to the whole cart. */
export const makeSelectLineFor = (productId: number) =>
  createSelector([selectCartLines], (lines) =>
    lines.find((line) => line.productId === productId),
  );
