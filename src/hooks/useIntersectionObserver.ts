import { useEffect, useRef, useState, type RefObject } from 'react';

export interface UseIntersectionObserverOptions extends IntersectionObserverInit {
  /**
   * Once the element has been seen, stop observing and keep reporting "visible" forever.
   *
   * This is what you want for lazy-loaded images, "animate in on scroll", and impression
   * tracking: the answer to "has this been seen?" is monotonic — it can go false→true but
   * never back — so continuing to observe just burns callbacks and, worse, would re-trigger
   * an entry animation every time the user scrolls the element off and back on.
   */
  freezeOnceVisible?: boolean;
}

/**
 * IntersectionObserver, wrapped.
 *
 * WHY NOT scroll + getBoundingClientRect(): that approach runs your code on the main thread
 * for every scroll event and calls a layout-forcing API each time. IntersectionObserver is
 * computed off the main thread by the browser's compositor and delivers batched, throttled
 * callbacks. For a product grid with 60 lazy images it is the difference between a smooth
 * scroll and a janky one.
 *
 * Used in this app by: lazy image loading, the infinite-scroll sentinel (`useInfiniteScroll`),
 * and `useOnScreen`.
 */
export function useIntersectionObserver(
  ref: RefObject<Element | null>,
  options: UseIntersectionObserverOptions = {},
): IntersectionObserverEntry | null {
  const { threshold = 0, root = null, rootMargin = '0px', freezeOnceVisible = false } = options;

  const [entry, setEntry] = useState<IntersectionObserverEntry | null>(null);

  // Once frozen, we never observe again. A ref (not state) because flipping it must not, by
  // itself, cause a render — the `setEntry` that accompanies it already does.
  const frozen = useRef(false);

  // `threshold` is very often passed as an inline array (`[0, 0.5, 1]`) — a new reference on
  // every render. Serialising it means an unchanged threshold does not tear down and rebuild
  // the observer on every render.
  const thresholdKey = JSON.stringify(threshold);

  useEffect(() => {
    const node = ref.current;

    // Bail out cleanly rather than throwing: the ref may not be attached yet (conditional
    // render), and IntersectionObserver does not exist in jsdom/older Safari without a
    // polyfill.
    if (!node || typeof IntersectionObserver === 'undefined') return;
    if (freezeOnceVisible && frozen.current) return;

    const observer = new IntersectionObserver(
      (entries) => {
        for (const observed of entries) {
          setEntry(observed);
          if (freezeOnceVisible && observed.isIntersecting) {
            frozen.current = true;
            // Disconnect from inside the callback — this is the "freeze".
            observer.disconnect();
          }
        }
      },
      { threshold: JSON.parse(thresholdKey) as number | number[], root, rootMargin },
    );

    observer.observe(node);

    // MUST disconnect. An IntersectionObserver holds a strong reference to the observed node
    // and to this closure; leaving it alive keeps a detached DOM subtree (and everything the
    // callback closes over) out of the reach of GC. On a list page that mounts/unmounts
    // hundreds of cards, that leak is measurable within a minute.
    return () => observer.disconnect();
  }, [ref, thresholdKey, root, rootMargin, freezeOnceVisible]);

  return entry;
}
