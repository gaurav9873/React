import { useEffect, useRef, type DependencyList, type EffectCallback } from 'react';

/**
 * A structural (deep) equality check. Enough for JSON-ish props: plain objects, arrays,
 * primitives. Deliberately does not attempt Map/Set/Date/class instances — if your deps
 * contain those, a deep-compare effect is the wrong tool and you should be memoizing upstream.
 */
function deepEqual(a: unknown, b: unknown): boolean {
  if (Object.is(a, b)) return true;
  if (typeof a !== 'object' || typeof b !== 'object' || a === null || b === null) return false;

  if (Array.isArray(a) !== Array.isArray(b)) return false;

  const aKeys = Object.keys(a as Record<string, unknown>);
  const bKeys = Object.keys(b as Record<string, unknown>);
  if (aKeys.length !== bKeys.length) return false;

  return aKeys.every(
    (key) =>
      Object.hasOwn(b as object, key) &&
      deepEqual((a as Record<string, unknown>)[key], (b as Record<string, unknown>)[key]),
  );
}

/**
 * `useEffect`, but the dependency array is compared by VALUE instead of by REFERENCE.
 *
 * WHY IT EXISTS
 * React compares deps with `Object.is` — reference equality. So this effect re-runs on every
 * single render, forever:
 *
 *     const filters = { category: 'audio', maxPrice: 200 };   // new object every render
 *     useEffect(() => { fetchProducts(filters); }, [filters]); // ← infinite refetch loop
 *
 * The object is deep-equal each time and referentially different each time. React cannot know
 * you meant "same filters"; `Object.is` says they differ, so the effect fires, which often
 * setStates, which renders, which builds a new object… Deep-comparing the deps stops it.
 *
 * ⚠️  WARNING — NEEDING THIS IS ALMOST ALWAYS A SYMPTOM, NOT A SOLUTION.
 * If a deep-compare effect fixes your bug, the real bug is upstream: an object or array is
 * being constructed inline when it should have a stable identity. Ranked list of proper fixes,
 * try them in this order:
 *
 *   1. Depend on the PRIMITIVES, not the object:
 *        useEffect(() => …, [filters.category, filters.maxPrice]);
 *      Zero cost, zero magic, and the dep list now documents what the effect actually reads.
 *   2. Memoize the object where it is CREATED: `useMemo(() => ({ category, maxPrice }), [...])`.
 *      Fixes it for every consumer, not just this one effect — including any `React.memo`
 *      children you are currently defeating without realising.
 *   3. Hoist it out of the component entirely if it is a constant.
 *   4. Only if the dep is genuinely dynamic, genuinely deep, and genuinely out of your control
 *      (a config object handed to you by a third-party library): reach for this hook.
 *
 * And it is not free: a deep compare runs on EVERY render, and on a large object that cost is
 * real. You have traded "effect runs too often" for "we deep-compare a tree 60 times a second".
 */
export function useDeepCompareEffect(effect: EffectCallback, deps: DependencyList): void {
  const depsRef = useRef<DependencyList | undefined>(undefined);

  // A counter is the trick that makes this work: we cannot hand a variable-length dep array to
  // useEffect (React requires a constant size), so we give it ONE dep — a number we bump only
  // when the deep compare says something really changed. React's own reference comparison on
  // that number then does exactly the right thing.
  const signal = useRef(0);

  if (depsRef.current === undefined || !deepEqual(depsRef.current, deps)) {
    depsRef.current = deps;
    signal.current += 1;
  }

  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(effect, [signal.current]);
}
