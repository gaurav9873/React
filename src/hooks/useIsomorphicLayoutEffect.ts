import { useEffect, useLayoutEffect } from 'react';

/**
 * `useLayoutEffect` on the client, `useEffect` on the server.
 *
 * WHY IT EXISTS
 * `useLayoutEffect` runs synchronously AFTER the DOM has been mutated but BEFORE the browser
 * paints. On the server there is no DOM and there is no paint — `renderToString` produces
 * HTML in one pass and never commits — so a layout effect can never run there. React knows
 * this and warns:
 *
 *   "useLayoutEffect does nothing on the server, because its effect cannot be encoded into
 *    the renderer's output format."
 *
 * The warning is telling you something real: any DOM measurement you do in a layout effect
 * is missing from the server-rendered HTML, so the markup the user first sees may differ from
 * what the client produces (a tooltip positioned at 0,0 until hydration, for example).
 *
 * WHAT THIS HOOK ACTUALLY DOES
 * It silences the warning by swapping in `useEffect` on the server, where both are no-ops
 * anyway. It does NOT fix the underlying "I cannot measure the DOM on the server" problem —
 * it just stops the console noise for the very common case of a *library* hook that uses a
 * layout effect purely for a client-side concern (attaching a listener, syncing a ref).
 *
 * WHEN NOT TO USE IT: as a way to make a warning go away without understanding it. If your
 * layout effect produces visual output that must be right on first paint, the honest fixes
 * are to render a sensible default server-side, or to not render the thing until mounted.
 *
 * This app is client-rendered (Vite SPA), so the `typeof window` check never actually flips —
 * but every hook library ships this, and being able to explain it is the point.
 */
export const useIsomorphicLayoutEffect =
  typeof window !== 'undefined' ? useLayoutEffect : useEffect;
