import { useRef } from 'react';

/**
 * How many times has this component rendered?
 *
 * This is the instrument that makes the whole Performance Lab honest. A demo that *claims*
 * `React.memo` prevented a re-render is worthless; a demo that shows the number sitting at 1
 * while the sibling climbs to 47 is a proof.
 *
 * WHY A REF AND NOT STATE: incrementing state during render would schedule another render,
 * which would increment it again — an infinite loop. A ref is mutable storage that survives
 * renders WITHOUT causing one, so it can observe the render cycle without disturbing it.
 * (The classic phrasing: a ref is React's escape hatch out of the render cycle.)
 *
 * CAVEAT — STRICTMODE. In development, StrictMode deliberately renders every component twice
 * to smoke out impure renders. So this counter increments by 2 per real update in dev, and by
 * 1 in production. That does not break the demos (both the memoized and non-memoized column
 * are doubled equally, so the CONTRAST is still exactly right), but you must know why the
 * number is not the one you expected — an interviewer will absolutely ask.
 *
 * Mutating a ref during render is technically a side effect in a render function. It is
 * tolerated here because it is idempotent-in-spirit and dev-only instrumentation; do not
 * copy the pattern into production logic.
 */
export function useRenderCount(): number {
  const count = useRef(0);
  count.current += 1;
  return count.current;
}
