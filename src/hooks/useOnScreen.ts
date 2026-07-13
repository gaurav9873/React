import { type RefObject } from 'react';
import {
  useIntersectionObserver,
  type UseIntersectionObserverOptions,
} from './useIntersectionObserver';

/**
 * "Is this element visible?" — a thin boolean wrapper over `useIntersectionObserver`.
 *
 * The full hook hands back the raw `IntersectionObserverEntry` (intersectionRatio, bounding
 * rects, the works). 90% of call sites only ever ask `entry?.isIntersecting`, and a hook whose
 * return value has to be `?.`-ed at every call site is a hook with the wrong shape. So this
 * exists purely to give that dominant case a clean API:
 *
 *     const seen = useOnScreen(ref, { freezeOnceVisible: true });
 *
 * That is composition, and it is the argument FOR custom hooks generally: the primitive stays
 * general, and a two-line wrapper makes the common case pleasant. Building the wrapper as a
 * second, duplicated IntersectionObserver implementation would be the mistake.
 *
 * `freezeOnceVisible` defaults to false here (a live "is it on screen right now?"); pass true
 * for lazy-loading and impression tracking, where the answer only ever needs to go false→true.
 */
export function useOnScreen(
  ref: RefObject<Element | null>,
  options: UseIntersectionObserverOptions = {},
): boolean {
  const entry = useIntersectionObserver(ref, options);
  return entry?.isIntersecting ?? false;
}
