import { useDebugValue } from 'react';
import { useToggle } from './useToggle';

/**
 * A custom hook that labels itself in React DevTools.
 *
 * `useDebugValue` only runs inside a CUSTOM hook, and only shows up when DevTools is open —
 * React skips the formatter entirely otherwise, which is why the (optional) second argument
 * is a lazy formatter function: expensive formatting is not paid for in production.
 */
export function useToggleWithDebug(initial = false) {
  const toggle = useToggle(initial);
  useDebugValue(toggle.value ? 'ON' : 'OFF');
  return toggle;
}

/* ------------------------------------------------------------------ */
/* Existing hooks (upgraded)                                           */
/* ------------------------------------------------------------------ */
export * from './useCopyToClipboard';
export * from './useDebounce'; // + useDebouncedCallback
export * from './useEventListener';
export * from './useFetch';
export * from './useForm';
export * from './useInfiniteScroll';
export * from './useIntersectionObserver';
export * from './useInterval';
export * from './useIsMounted';
export * from './useLocalStorage';
export * from './useMediaQuery';
export * from './useOnClickOutside';
export * from './usePrevious';
export * from './useThrottle'; // + useThrottledCallback
export * from './useTimeout';
export * from './useToggle';
export * from './useWindowSize';

/* ------------------------------------------------------------------ */
/* Added                                                               */
/* ------------------------------------------------------------------ */
export * from './useAsync';
export * from './useControllableState';
export * from './useDeepCompareEffect';
export * from './useHover';
export * from './useIsomorphicLayoutEffect';
export * from './useKeyPress';
export * from './useOnScreen';
export * from './useRenderCount';
export * from './useUpdateEffect';
export * from './useWhyDidYouUpdate';

/*
 * NOT ADDED, on purpose: `useClickAway`.
 * It is the exact same hook as `useOnClickOutside` (which already exists above) under a
 * different name — listen on document for mousedown/touchstart, ignore events inside the ref.
 * Shipping both would be two names for one behaviour, and the day someone fixes a bug in one
 * of them is the day they diverge. If you prefer the name, rename the file; do not duplicate it.
 */
