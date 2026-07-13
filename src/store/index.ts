import { configureStore } from '@reduxjs/toolkit';
import { useDispatch, useSelector, useStore } from 'react-redux';
import cartReducer from './cartSlice';
import uiReducer from './uiSlice';
import { cartPersistenceMiddleware, loadCartLines } from './persistence';

/**
 * `configureStore` over the legacy `createStore`: it wires up the Redux DevTools, adds
 * redux-thunk, and — the part people forget — installs two dev-only checks that catch
 * the two classic Redux bugs before they ship:
 *
 *   - the immutability check: warns if a reducer mutated state OUTSIDE Immer's draft
 *     (e.g. mutating a value captured in a closure), which produces the maddening bug
 *     where state changes but nothing re-renders, because the reference never changed.
 *   - the serializability check: warns when a Date, Map, Promise or class instance ends
 *     up in the store, which silently breaks time-travel debugging and persistence.
 *
 * Both are disabled in production builds, so they cost nothing at runtime.
 */
export function makeStore(preloadedCartLines = loadCartLines()) {
  return configureStore({
    reducer: {
      cart: cartReducer,
      ui: uiReducer,
    },
    // Rehydrating via `preloadedState` rather than dispatching a HYDRATE action means
    // the very first render already has the cart — no empty-then-populated flash, and
    // no extra render pass.
    preloadedState: {
      cart: { lines: preloadedCartLines, isOpen: false },
    },
    middleware: (getDefault) => getDefault().concat(cartPersistenceMiddleware),
  });
}

export const store = makeStore();

/* ------------------------------------------------------------------ */
/* Typed hooks                                                         */
/* ------------------------------------------------------------------ */

// Inferred from the store rather than hand-written, so the types can never drift from
// the actual reducer map — add a slice and RootState updates itself.
export type AppStore = ReturnType<typeof makeStore>;
export type RootState = ReturnType<AppStore['getState']>;
export type AppDispatch = AppStore['dispatch'];

/**
 * Pre-typed hooks. Always import THESE, never the raw ones from react-redux — otherwise
 * every component has to annotate `useSelector((state: RootState) => ...)` by hand, and
 * `useDispatch()` returns a dispatch that does not know about thunks.
 */
export const useAppDispatch = useDispatch.withTypes<AppDispatch>();
export const useAppSelector = useSelector.withTypes<RootState>();
export const useAppStore = useStore.withTypes<AppStore>();
