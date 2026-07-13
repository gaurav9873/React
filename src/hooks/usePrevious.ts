import { useEffect, useRef } from 'react';

/**
 * The previous value of a prop or state — from the PREVIOUS COMMIT, not the previous render.
 *
 * WHY A REF, AND WHY IT WORKS
 * The rule that makes this hook tick is the ORDER of things in a React update:
 *
 *   1. React renders the component. `usePrevious` runs and RETURNS `ref.current` — which
 *      still holds whatever was written during the last commit. That is the "previous" value.
 *   2. React commits the result to the DOM.
 *   3. THEN the effect runs and overwrites `ref.current` with the current value, ready to be
 *      returned as "previous" on the next render.
 *
 * So the return value is always one commit behind, which is exactly what you asked for. The
 * reason it must be a ref and not state is circularity: writing the previous value into state
 * would schedule a render, which would write it again, forever. A ref is mutable storage that
 * survives renders and does NOT trigger one — that is its entire purpose.
 *
 * "Previous COMMIT, not previous render" matters under StrictMode and concurrent rendering,
 * where React may render a component twice (or throw a render away) without committing. The
 * effect only runs on commit, so `usePrevious` is not fooled by discarded renders.
 *
 * WHEN TO USE: detecting a transition ("the price just dropped", "the user just went from 0
 * to 3 items"), animating a delta, or debugging a re-render.
 * WHEN NOT TO: as a substitute for deriving state properly. If you find yourself comparing
 * previous props to decide whether to reset state, the idiomatic answer is usually a `key`
 * on the component instead.
 */
export function usePrevious<T>(value: T): T | undefined {
  const ref = useRef<T | undefined>(undefined);

  useEffect(() => {
    ref.current = value;
  }, [value]);

  // Returned BEFORE the effect above has run for this render → this is the last commit's value.
  return ref.current;
}
