import { useCallback, useRef, useState } from 'react';

export interface UseControllableStateOptions<T> {
  /** The CONTROLLED value. If this is not `undefined`, the parent owns the state. */
  value?: T;
  /** The UNCONTROLLED initial value. Used only on the first render — later changes are ignored. */
  defaultValue: T;
  /** Called on every change, in BOTH modes. The parent always gets told. */
  onChange?: (value: T) => void;
  /** Name used in the dev warnings below. */
  name?: string;
}

/**
 * ============================================================================
 *  The hook behind every real design-system component.
 * ============================================================================
 *
 * Every serious component library (Radix, Headless UI, MUI, Ant, react-aria) exposes the same
 * dual API, and this hook is how:
 *
 *     <Select value={v} onChange={setV} />   // CONTROLLED   — the parent owns the state
 *     <Select defaultValue="audio" />        // UNCONTROLLED — the component owns the state
 *
 * WHY BOTH, rather than picking one:
 *   - Controlled-only forces every consumer to wire up `useState` even for a dropdown whose
 *     value they only read on submit. It is ceremony, and it is the reason people write
 *     wrapper components around your library.
 *   - Uncontrolled-only makes it impossible to drive the component from outside — you cannot
 *     reset it on form clear, sync it to the URL, or make two widgets agree.
 *   The dual API costs you ~20 lines (this hook) and buys both.
 *
 * THE CONTRACT, and the three details people get wrong:
 *
 *  1. `value !== undefined` is what decides the mode — NOT `value !== null`. `null` is a
 *     perfectly good controlled value ("nothing selected"). `undefined` is the only sentinel
 *     that means "the parent is not driving this".
 *
 *  2. THE MODE IS LOCKED IN ON FIRST RENDER. Going uncontrolled → controlled mid-life (value
 *     starts `undefined` because state was loading, then becomes a string) is the classic bug
 *     React warns about: "A component is changing an uncontrolled input to be controlled."
 *     For a DOM input it also blows away the cursor position, because React swaps how it
 *     manages the node. `isControlledRef` freezes the decision and we warn loudly in dev
 *     rather than silently misbehaving. (The fix at the call site is always the same: seed
 *     your state with `''`, not `undefined`.)
 *
 *  3. `onChange` FIRES IN BOTH MODES. In controlled mode it is the only way the parent finds
 *     out. In uncontrolled mode the parent is not driving the value, but it still very often
 *     wants to *observe* it (analytics, "unsaved changes" flags). A hook that only calls
 *     `onChange` when controlled is subtly broken.
 *
 * The internal `useState` is kept and updated even in controlled mode — it costs nothing, and
 * it means the component keeps working if a consumer flips modes (badly) at runtime.
 */
export function useControllableState<T>({
  value,
  defaultValue,
  onChange,
  name = 'component',
}: UseControllableStateOptions<T>): [T, (next: T | ((prev: T) => T)) => void] {
  const [uncontrolledValue, setUncontrolledValue] = useState<T>(defaultValue);

  const isControlled = value !== undefined;

  // Frozen on the first render. See point 2 above.
  const isControlledRef = useRef(isControlled);

  if (import.meta.env.DEV && isControlledRef.current !== isControlled) {
    console.error(
      `[useControllableState] ${name} is changing from ` +
        `${isControlledRef.current ? 'CONTROLLED to UNCONTROLLED' : 'UNCONTROLLED to CONTROLLED'}. ` +
        `Decide which one it is for the lifetime of the component. If the value arrives ` +
        `asynchronously, initialise your state with a real empty value (e.g. '') rather than ` +
        `undefined, or don't render ${name} until the data is there.`,
    );
  }

  // Latest-ref so the returned setter is stable even when `onChange` is an inline arrow.
  const onChangeRef = useRef(onChange);
  onChangeRef.current = onChange;

  const currentRef = useRef<T>(uncontrolledValue);
  currentRef.current = isControlled ? (value as T) : uncontrolledValue;

  const setValue = useCallback(
    (next: T | ((prev: T) => T)) => {
      // Support the functional-update form (`setValue(q => q + 1)`) in BOTH modes. In
      // controlled mode "prev" is the parent's current value, read from a ref so this setter
      // never needs to be re-created and can therefore be passed to a memoized child.
      const resolved =
        typeof next === 'function'
          ? (next as (prev: T) => T)(currentRef.current)
          : next;

      if (Object.is(resolved, currentRef.current)) return; // no-op change: don't churn.

      if (!isControlledRef.current) {
        setUncontrolledValue(resolved);
      }
      // In controlled mode we do NOT setState locally as the source of truth — we tell the
      // parent and wait for the new `value` prop to come back down. That round trip is what
      // gives the parent the power to REJECT or TRANSFORM the change (clamp a quantity to
      // stock, uppercase a coupon code). Optimistically updating local state here would break
      // that, and is the bug that makes "controlled" components feel uncontrollable.
      onChangeRef.current?.(resolved);
    },
    [],
  );

  const resolvedValue = isControlled ? (value as T) : uncontrolledValue;

  return [resolvedValue, setValue];
}
