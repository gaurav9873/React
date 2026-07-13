import { useEffect, useRef, useState } from 'react';

export interface UseKeyPressOptions {
  /** Where to listen. Default: window (a global shortcut). */
  target?: Window | Document | HTMLElement | null;
  /** Fired once per keydown, in addition to the boolean state being flipped. */
  onKeyDown?: (event: KeyboardEvent) => void;
  /** `event.preventDefault()` — for shortcuts the browser would otherwise steal (⌘K, "/"). */
  preventDefault?: boolean;
  enabled?: boolean;
}

/**
 * Track whether a key (by `KeyboardEvent.key`: 'Escape', 'Enter', 'k', '/') is currently down.
 *
 * WHY `event.key` AND NOT `event.keyCode`: `keyCode` is deprecated, is a physical-layout number
 * (so it lies on a Dvorak or AZERTY keyboard), and is unreadable at the call site. `event.key`
 * is the character/name the user actually produced. Use `event.code` only when you genuinely
 * mean the physical key (WASD in a game).
 *
 * The 'keyup that never comes' gotcha, handled below: hold a key, then switch tabs or open a
 * native menu — the `keyup` lands somewhere else and this hook would stay stuck at `true`
 * forever. The `blur` listener resets it.
 *
 * E-commerce use: '/' focuses the search box, 'Escape' closes the cart drawer.
 */
export function useKeyPress(targetKey: string, options: UseKeyPressOptions = {}): boolean {
  const { target, onKeyDown, preventDefault = false, enabled = true } = options;
  const [isPressed, setIsPressed] = useState(false);

  // The latest-ref pattern again: `onKeyDown` is almost always an inline arrow, and we do not
  // want to tear down and re-attach a global keyboard listener on every render.
  const onKeyDownRef = useRef(onKeyDown);
  useEffect(() => {
    onKeyDownRef.current = onKeyDown;
  }, [onKeyDown]);

  useEffect(() => {
    if (!enabled) return;
    const node: EventTarget | null = target ?? (typeof window === 'undefined' ? null : window);
    if (!node) return;

    const matches = (event: KeyboardEvent) =>
      event.key.toLowerCase() === targetKey.toLowerCase();

    const handleDown = (event: Event) => {
      const keyEvent = event as KeyboardEvent;
      if (!matches(keyEvent)) return;
      if (preventDefault) keyEvent.preventDefault();
      setIsPressed(true);
      onKeyDownRef.current?.(keyEvent);
    };

    const handleUp = (event: Event) => {
      if (matches(event as KeyboardEvent)) setIsPressed(false);
    };

    // See above: without this, tabbing away mid-keypress leaves `isPressed` stuck true.
    const handleBlur = () => setIsPressed(false);

    node.addEventListener('keydown', handleDown);
    node.addEventListener('keyup', handleUp);
    window.addEventListener('blur', handleBlur);

    return () => {
      node.removeEventListener('keydown', handleDown);
      node.removeEventListener('keyup', handleUp);
      window.removeEventListener('blur', handleBlur);
    };
  }, [targetKey, target, preventDefault, enabled]);

  return isPressed;
}
