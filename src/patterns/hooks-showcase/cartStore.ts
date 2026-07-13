/**
 * A tiny EXTERNAL STORE — deliberately written with no React in it at all.
 *
 * This is the shape every state library (Redux, Zustand, Jotai, Valtio) boils down to:
 *   - some state held outside React,
 *   - a `subscribe(listener) => unsubscribe` function,
 *   - a `getSnapshot()` that returns the current state.
 *
 * Those two functions are exactly the contract `useSyncExternalStore` asks for. Which is the
 * point: once you have seen this file, "how does Zustand work?" has an answer.
 *
 * ── THE CRITICAL DETAIL: getSnapshot MUST RETURN A CACHED, STABLE REFERENCE ──
 *
 * React calls `getSnapshot()` on every render and compares the result with `Object.is` to decide
 * whether to re-render. If it returned a NEW object each call —
 *
 *     getSnapshot: () => ({ items: [...state.items] })   // ☠️
 *
 * — then every comparison fails, so React re-renders, so it calls getSnapshot again, which
 * returns another new object… React detects this and throws:
 *
 *     "The result of getSnapshot should be cached to avoid an infinite loop."
 *
 * So the store keeps ONE immutable state object and replaces it only when something really
 * changes. That is why every action below does `state = { ...state, … }` and nothing mutates in
 * place.
 */

export interface CartStoreItem {
  id: number;
  title: string;
  price: number;
  quantity: number;
}

export interface CartStoreState {
  items: CartStoreItem[];
  updatedAt: number;
}

type Listener = () => void;

// THE state object. Replaced wholesale on every change; never mutated.
let state: CartStoreState = { items: [], updatedAt: Date.now() };

const listeners = new Set<Listener>();

function emit() {
  for (const listener of listeners) listener();
}

export const cartStore = {
  /** The `subscribe` half of the useSyncExternalStore contract. MUST return an unsubscribe fn. */
  subscribe(listener: Listener): () => void {
    listeners.add(listener);
    return () => {
      listeners.delete(listener);
    };
  },

  /**
   * The `getSnapshot` half. Returns the SAME reference until the state actually changes — this
   * is the cached snapshot React requires, not a fresh object per call.
   */
  getSnapshot(): CartStoreState {
    return state;
  },

  /**
   * `getServerSnapshot` — the third, optional argument. On the server (and during hydration)
   * there is no live store to read, so React uses this instead. Returning a stable EMPTY cart
   * means the server HTML and the first client render agree, which is what avoids a hydration
   * mismatch. It must be a module constant, not a fresh object, for the same caching reason.
   */
  getServerSnapshot(): CartStoreState {
    return EMPTY_STATE;
  },

  /* ---- actions: plain functions, no React ---- */

  add(item: Omit<CartStoreItem, 'quantity'>) {
    const existing = state.items.find((line) => line.id === item.id);
    state = {
      items: existing
        ? state.items.map((line) =>
            line.id === item.id ? { ...line, quantity: line.quantity + 1 } : line,
          )
        : [...state.items, { ...item, quantity: 1 }],
      updatedAt: Date.now(),
    };
    emit();
  },

  remove(id: number) {
    state = { items: state.items.filter((line) => line.id !== id), updatedAt: Date.now() };
    emit();
  },

  clear() {
    state = { items: [], updatedAt: Date.now() };
    emit();
  },

  /** For the demo: how many components are currently subscribed. */
  listenerCount(): number {
    return listeners.size;
  },
};

const EMPTY_STATE: CartStoreState = { items: [], updatedAt: 0 };

/** Derived selectors — pure functions of the snapshot, so they are trivially testable. */
export const selectItemCount = (snapshot: CartStoreState): number =>
  snapshot.items.reduce((sum, line) => sum + line.quantity, 0);

export const selectTotal = (snapshot: CartStoreState): number =>
  snapshot.items.reduce((sum, line) => sum + line.price * line.quantity, 0);
