import { useCallback, useEffect, useRef, useState } from 'react';

/**
 * DEBOUNCE vs THROTTLE — the canonical answer, because it gets asked every single time.
 *
 *   DEBOUNCE: "wait until the user STOPS." Every new event resets the timer; the callback
 *   fires once, `delay` ms after the LAST event. Canonical example: SEARCH-AS-YOU-TYPE.
 *   You do not want a request per keystroke — you want one request once they pause.
 *
 *   THROTTLE: "at most once every N ms, no matter what." The callback keeps firing on a
 *   fixed cadence while events keep coming. Canonical example: a SCROLL / RESIZE / mousemove
 *   handler — you need to keep reacting *during* the gesture, and a debounce would give you
 *   nothing at all until the user stopped moving.
 *
 * Rule of thumb: if dropping the intermediate events is fine → debounce.
 * If you must keep reacting *during* the burst → throttle.
 *
 * VALUE debouncing vs FUNCTION debouncing (the second half of the question):
 *   - `useDebounce(value, delay)` lags a piece of *state*. Use it when the debounced thing
 *     is an input to render/effects: `const q = useDebounce(search, 300)`, then fetch on `q`.
 *   - `useDebouncedCallback(fn, delay)` debounces an *action*. Use it when there is no value
 *     to lag — autosave, an analytics ping, a "check if this SKU exists" call fired from a
 *     change handler.
 *   Both live here because interviewers routinely ask you to write the one you didn't.
 */
export function useDebounce<T>(value: T, delay: number): T {
  const [debounced, setDebounced] = useState(value);

  useEffect(() => {
    const timer = setTimeout(() => setDebounced(value), delay);

    // The cleanup IS the mechanism, not a tidy-up afterthought. It runs before EVERY re-run
    // of the effect, so a new keystroke (new `value`) cancels the pending timer from the
    // previous one — that "reset the clock" behaviour is precisely what debouncing is. It
    // also runs on unmount, which is what stops `setDebounced` firing into a dead component.
    //
    // `delay` is in the dep array deliberately: a caller that changes the delay (slower
    // debounce on a metered connection, say) gets the new delay applied on the next value
    // rather than silently keeping a stale timer alive.
    return () => clearTimeout(timer);
  }, [value, delay]);

  return debounced;
}

export interface DebouncedCallback<Args extends unknown[]> {
  (...args: Args): void;
  /** Drop the pending invocation — e.g. the user pressed Escape or navigated away. */
  cancel: () => void;
  /** Run the pending invocation NOW — e.g. on blur, or when the form is submitted early. */
  flush: () => void;
}

/**
 * Debounce a FUNCTION rather than a value.
 *
 * Two details separate a correct implementation from a broken one:
 *
 *  1. The latest `callback` lives in a ref. If we closed over `callback` directly, the
 *     returned function would have to be re-created whenever the callback's identity changed
 *     — which for the inline arrow that 95% of callers pass is *every render*. Re-creating
 *     it resets the timer, so the debounce would never actually fire. Ref => stable returned
 *     function + always-fresh callback. (Same trick as `useEventListener`.)
 *
 *  2. Timers are cleared on unmount. Otherwise the callback fires into a component that no
 *     longer exists — the classic "state update on an unmounted component" leak.
 */
export function useDebouncedCallback<Args extends unknown[]>(
  callback: (...args: Args) => void,
  delay: number,
): DebouncedCallback<Args> {
  const callbackRef = useRef(callback);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const pendingArgsRef = useRef<Args | null>(null);

  // Assigned in an effect, not during render: mutating a ref during render is a side effect,
  // and under StrictMode / concurrent rendering a render pass can be thrown away entirely.
  useEffect(() => {
    callbackRef.current = callback;
  }, [callback]);

  const cancel = useCallback(() => {
    if (timerRef.current !== null) clearTimeout(timerRef.current);
    timerRef.current = null;
    pendingArgsRef.current = null;
  }, []);

  const flush = useCallback(() => {
    if (timerRef.current === null || pendingArgsRef.current === null) return;
    clearTimeout(timerRef.current);
    const args = pendingArgsRef.current;
    timerRef.current = null;
    pendingArgsRef.current = null;
    callbackRef.current(...args);
  }, []);

  useEffect(() => cancel, [cancel]);

  const debounced = useCallback(
    (...args: Args) => {
      pendingArgsRef.current = args;
      if (timerRef.current !== null) clearTimeout(timerRef.current);
      timerRef.current = setTimeout(() => {
        timerRef.current = null;
        pendingArgsRef.current = null;
        callbackRef.current(...args);
      }, delay);
    },
    [delay],
  );

  // `Object.assign` hangs cancel/flush off the same function object, matching the
  // lodash.debounce API people already expect. The identity only changes when `delay` does.
  return Object.assign(debounced, { cancel, flush }) as DebouncedCallback<Args>;
}
