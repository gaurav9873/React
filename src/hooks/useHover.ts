import { useCallback, useRef, useState } from 'react';

/**
 * Is the pointer over this element?
 *
 * Implemented with a CALLBACK REF that attaches the listeners itself, rather than
 * `useRef` + `useEffect`. The difference is worth knowing:
 *
 *   - `useRef` + `useEffect(..., [])` subscribes once, after the first commit. If the element
 *     is conditionally rendered and only appears later, `ref.current` was `null` when the
 *     effect ran and the listeners are never attached. The instinctive fix — putting
 *     `ref.current` in the dep array — does nothing, because mutating a ref does not re-run
 *     anything and does not re-render.
 *   - A CALLBACK REF is invoked BY REACT with the node the instant it attaches, and with
 *     `null` the instant it detaches. It is therefore impossible to miss a node, however
 *     conditionally it is rendered. (React 19 also lets a callback ref return a cleanup
 *     function; doing the teardown explicitly on the `null` call works on every version and
 *     is easier to read.)
 *
 * `mouseenter`/`mouseleave`, not `mouseover`/`mouseout`: the latter pair BUBBLES, so moving
 * the pointer onto a button inside the card fires an "out" followed by a fresh "over", and the
 * hover state flickers on every internal boundary.
 *
 * ACCESSIBILITY: hover is not an interaction a keyboard or touch user has. Anything revealed
 * only on hover must also be reachable on focus (`focus-within`), and it must never be the
 * only route to an action.
 */
export function useHover<T extends HTMLElement>() {
  const [isHovered, setIsHovered] = useState(false);
  const cleanupRef = useRef<(() => void) | null>(null);

  const ref = useCallback((node: T | null) => {
    // Detach from the previous node first — React calls the callback with `null` before
    // calling it with a new node, but being explicit keeps this correct even if that changes.
    cleanupRef.current?.();
    cleanupRef.current = null;

    if (node === null) {
      // The node went away (item unmounted while hovered). `mouseleave` will never arrive, so
      // reset here or the state is stuck at `true` forever.
      setIsHovered(false);
      return;
    }

    const onEnter = () => setIsHovered(true);
    const onLeave = () => setIsHovered(false);

    node.addEventListener('mouseenter', onEnter);
    node.addEventListener('mouseleave', onLeave);

    cleanupRef.current = () => {
      node.removeEventListener('mouseenter', onEnter);
      node.removeEventListener('mouseleave', onLeave);
    };
  }, []);

  return [ref, isHovered] as const;
}
