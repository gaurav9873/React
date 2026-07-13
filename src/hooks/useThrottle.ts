import { useCallback, useEffect, useRef, useState } from 'react';

/**
 * Throttle a VALUE: re-emit at most once per `interval`.
 *
 * See `useDebounce` for the full debounce-vs-throttle comparison. Short version: throttle
 * keeps updating *during* a burst (scroll position, window size, a drag); debounce emits only
 * once the burst ends (search-as-you-type).
 *
 * This is a leading-edge + trailing-edge throttle. The first value passes through
 * immediately, and the LAST value of a burst is not dropped — it is scheduled for the moment
 * the current window closes. A leading-edge-only throttle loses that final value, which for
 * a scroll handler means the UI freezes a few hundred pixels from where the user actually
 * stopped. That trailing edge is the bug interviewers look for.
 */
export function useThrottle<T>(value: T, interval: number): T {
  const [throttled, setThrottled] = useState(value);

  // A ref, not state: it must survive renders but must never cause one. That is exactly the
  // "instance variable" role of useRef, as opposed to its "DOM handle" role.
  const lastRan = useRef(Date.now());

  useEffect(() => {
    const elapsed = Date.now() - lastRan.current;

    if (elapsed >= interval) {
      lastRan.current = Date.now();
      setThrottled(value);
      return;
    }

    const timer = setTimeout(
      () => {
        lastRan.current = Date.now();
        setThrottled(value);
      },
      interval - elapsed,
    );

    // Runs before every re-run and on unmount. A superseded trailing-edge timer MUST be
    // cancelled, or the throttle quietly degrades into "fire for every value, just late",
    // and an unmounted component still gets a setState.
    return () => clearTimeout(timer);
  }, [value, interval]);

  return throttled;
}

/**
 * Throttle a FUNCTION. Same value-vs-function distinction as `useDebouncedCallback`.
 *
 * Reach for this over `useThrottle` when there is no value to lag — a `mousemove` handler
 * that paints to a canvas, a scroll handler that pings analytics, a resize handler that
 * recomputes a layout.
 *
 * The returned function is stable across renders and reads the latest callback from a ref,
 * so passing an inline arrow does not reset the throttle window on every render.
 */
export function useThrottledCallback<Args extends unknown[]>(
  callback: (...args: Args) => void,
  interval: number,
): (...args: Args) => void {
  const callbackRef = useRef(callback);
  const lastRan = useRef(0);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    callbackRef.current = callback;
  }, [callback]);

  useEffect(
    () => () => {
      if (timerRef.current !== null) clearTimeout(timerRef.current);
    },
    [],
  );

  return useCallback(
    (...args: Args) => {
      const now = Date.now();
      const elapsed = now - lastRan.current;

      if (elapsed >= interval) {
        lastRan.current = now;
        callbackRef.current(...args);
        return;
      }

      // Trailing edge again: keep the most recent args and fire them when the window closes.
      if (timerRef.current !== null) clearTimeout(timerRef.current);
      timerRef.current = setTimeout(() => {
        lastRan.current = Date.now();
        timerRef.current = null;
        callbackRef.current(...args);
      }, interval - elapsed);
    },
    [interval],
  );
}
