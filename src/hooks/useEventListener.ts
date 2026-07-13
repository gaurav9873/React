import { useEffect, useRef, type RefObject } from 'react';
import { useIsomorphicLayoutEffect } from './useIsomorphicLayoutEffect';

/**
 * THE MOST INSTRUCTIVE HOOK IN THIS FOLDER: the "stale closure vs re-subscription" trade-off.
 *
 * Almost every caller passes an inline arrow:
 *
 *     useEventListener('scroll', () => setY(window.scrollY));
 *
 * That arrow is a BRAND NEW function object on every render. So consider the two naive
 * implementations:
 *
 *  (a) Put `handler` in the effect's dep array.
 *      → The effect re-runs on every render: removeEventListener + addEventListener, every
 *        single render. For a scroll/mousemove listener that fires 60×/s and setStates, that
 *        is a re-subscription per frame. Correct, but wasteful — and it silently breaks
 *        anything that cares about listener identity or ordering.
 *
 *  (b) Leave `handler` OUT of the dep array (`[eventName, element]`).
 *      → The effect subscribes once, but the listener it registered closed over the FIRST
 *        render's `handler`, which closed over the first render's props and state. The
 *        listener now reads values that are frozen in time. This is the STALE CLOSURE, and
 *        it is the single most common React bug in event/timer/subscription code.
 *
 * The fix — used below — is the "latest ref" pattern. The subscription depends only on
 * `eventName` + `element` (things that genuinely require a re-subscribe), while the handler
 * is read through a ref that is refreshed on every render. So we get:
 *
 *   - ONE addEventListener per element/event  (no churn), and
 *   - ALWAYS the latest handler                (no stale closure).
 *
 * The ref is written in a LAYOUT effect, not a passive one: layout effects flush before the
 * browser paints, so the ref is fresh even if an event fires between the commit and the next
 * passive-effect flush. This same pattern is what `useInterval`, `useTimeout` and
 * `useDebouncedCallback` in this folder all use, and it is what React's own (still
 * unreleased) `useEffectEvent` formalises.
 */

// Overload 1: window events (the default target).
export function useEventListener<K extends keyof WindowEventMap>(
  eventName: K,
  handler: (event: WindowEventMap[K]) => void,
  element?: Window | null,
  options?: boolean | AddEventListenerOptions,
): void;

// Overload 2: document events.
export function useEventListener<K extends keyof DocumentEventMap>(
  eventName: K,
  handler: (event: DocumentEventMap[K]) => void,
  element: RefObject<Document | null> | Document,
  options?: boolean | AddEventListenerOptions,
): void;

// Overload 3: an element, passed either as a ref (usual) or as the node itself.
export function useEventListener<
  K extends keyof HTMLElementEventMap,
  T extends HTMLElement = HTMLElement,
>(
  eventName: K,
  handler: (event: HTMLElementEventMap[K]) => void,
  element: RefObject<T | null> | T,
  options?: boolean | AddEventListenerOptions,
): void;

export function useEventListener(
  eventName: string,
  handler: (event: never) => void,
  element?: RefObject<EventTarget | null> | EventTarget | null,
  options?: boolean | AddEventListenerOptions,
): void {
  const savedHandler = useRef(handler);

  useIsomorphicLayoutEffect(() => {
    savedHandler.current = handler;
  }, [handler]);

  // `options` is usually an inline object literal (`{ passive: true }`) — a NEW REFERENCE on
  // every render. Putting it straight into the dep array would re-subscribe on every render, for
  // exactly the reason this whole hook exists to avoid.
  //
  // So: the object itself is kept in a ref (which preserves non-serialisable members such as an
  // AbortSignal), and only a stable KEY derived from its primitive fields drives the dep array.
  const optionsRef = useRef(options);
  optionsRef.current = options;

  const optionsKey =
    typeof options === 'boolean' || options == null
      ? String(options)
      : `${options.capture ?? false}|${options.once ?? false}|${options.passive ?? false}`;

  useEffect(() => {
    const target: EventTarget | null | undefined =
      element && 'current' in (element as RefObject<EventTarget | null>)
        ? (element as RefObject<EventTarget | null>).current
        : ((element as EventTarget | null | undefined) ??
          (typeof window === 'undefined' ? null : window));

    if (!target?.addEventListener) return;

    const listener: EventListener = (event) => {
      savedHandler.current(event as never);
    };

    // Captured once, so add and remove are guaranteed to be given the SAME options object.
    // (`removeEventListener` only matches a listener whose `capture` flag agrees — get that wrong
    // and the listener is never removed, which is a leak that is very hard to see.)
    const opts = optionsRef.current;

    target.addEventListener(eventName, listener, opts);
    return () => target.removeEventListener(eventName, listener, opts);

    // `element` is intentionally in the deps: if the caller passes a ref, the ref OBJECT is
    // stable and this never re-runs — which is the point (refs do not trigger re-renders, so
    // a ref whose `.current` fills in after mount needs the effect to run after commit, and
    // it does, because effects run after the DOM is attached).
  }, [eventName, element, optionsKey]);
}
