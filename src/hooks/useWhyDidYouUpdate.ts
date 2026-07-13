import { useEffect, useRef } from 'react';

export interface PropChange {
  from: unknown;
  to: unknown;
}

/**
 * Logs exactly WHICH prop changed between two renders — and, crucially, whether it changed by
 * VALUE or merely by REFERENCE.
 *
 * THIS IS THE ANSWER TO "how do you find unnecessary re-renders?"
 * The React DevTools Profiler tells you a component re-rendered and roughly why ("props
 * changed"). It does not always tell you that the culprit was `style={{ margin: 8 }}` — an
 * object literal that is deep-equal to the last one and referentially different from it, and
 * therefore defeats `React.memo` on every single render. This hook prints exactly that:
 *
 *   [why-did-you-update] ProductCard {
 *     onAddToCart: { from: ƒ, to: ƒ },      ← new function identity: needs useCallback
 *     filters:     { from: {…}, to: {…} },  ← new object identity: needs useMemo
 *   }
 *
 * The deep-equal-but-not-reference-equal case is called out explicitly below, because that is
 * the one people stare at for twenty minutes going "but it's the SAME".
 *
 * Sequence to fix a re-render problem, and the order matters:
 *   1. Is the component even expensive? Profile first. Most re-renders are free — React
 *      re-rendering a div is not a bug, and memoizing it is a net loss.
 *   2. If it is expensive: can you render FEWER things (virtualize) or move state DOWN so the
 *      expensive subtree is not under the state that changes? Structure beats memoization.
 *   3. Only then: `React.memo` + stabilise the props this hook fingered.
 *
 * DEV ONLY. It no-ops in production, and the whole thing tree-shakes to nothing.
 */
export function useWhyDidYouUpdate(
  name: string,
  props: Record<string, unknown>,
  enabled = import.meta.env.DEV,
): Record<string, PropChange> | null {
  const previous = useRef<Record<string, unknown> | undefined>(undefined);
  const changesRef = useRef<Record<string, PropChange> | null>(null);

  useEffect(() => {
    if (!enabled) return;

    if (previous.current) {
      const allKeys = new Set([...Object.keys(previous.current), ...Object.keys(props)]);
      const changes: Record<string, PropChange> = {};

      for (const key of allKeys) {
        const from = previous.current[key];
        const to = props[key];

        // `Object.is` is what React itself uses to bail out of a re-render, so it is the right
        // comparison to instrument with. It differs from `===` only for NaN and ±0 — but the
        // important part is that for objects/arrays/functions it compares IDENTITY.
        if (!Object.is(from, to)) {
          changes[key] = { from, to };
        }
      }

      if (Object.keys(changes).length > 0) {
        changesRef.current = changes;

        // The killer diagnostic: same content, different reference. If you see this, the prop
        // is being re-created on every parent render and no amount of React.memo on the CHILD
        // will help — the fix belongs in the PARENT (useMemo / useCallback / hoist the literal
        // out of the component / move it into a module constant).
        const referenceOnly = Object.entries(changes)
          .filter(([, { from, to }]) => {
            if (typeof from !== 'object' || typeof to !== 'object') return false;
            if (from === null || to === null) return false;
            try {
              return JSON.stringify(from) === JSON.stringify(to);
            } catch {
              return false;
            }
          })
          .map(([key]) => key);

        console.log(`[why-did-you-update] ${name}`, changes);
        if (referenceOnly.length > 0) {
          console.warn(
            `[why-did-you-update] ${name}: ${referenceOnly.join(', ')} changed by REFERENCE ` +
              `only — the value is deep-equal. Memoize it in the PARENT.`,
          );
        }
      }
    }

    previous.current = props;
  });

  return changesRef.current;
}
