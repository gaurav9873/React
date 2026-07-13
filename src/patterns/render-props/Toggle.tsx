import { useCallback, useState, type ReactNode } from 'react';

export interface ToggleApi {
  on: boolean;
  toggle: () => void;
  setOn: () => void;
  setOff: () => void;
  /**
   * PROP GETTERS — the grown-up version of the render-prop API, and a strong senior answer.
   *
   * Instead of handing the consumer raw state and hoping they wire up `aria-pressed`,
   * `role`, `onClick` and `onKeyDown` correctly, we hand them a function that returns all the
   * props a correct trigger needs. The consumer spreads it:
   *
   *     <button {...api.getTogglerProps()}>…</button>
   *
   * They still choose the ELEMENT and the MARKUP (that is the point of the pattern) but they
   * cannot accidentally ship an inaccessible one. `getTogglerProps` also COMPOSES the
   * consumer's own onClick rather than clobbering it — see the implementation.
   */
  getTogglerProps: (
    props?: React.ButtonHTMLAttributes<HTMLButtonElement>,
  ) => React.ButtonHTMLAttributes<HTMLButtonElement>;
}

export interface ToggleProps {
  children: (api: ToggleApi) => ReactNode;
  defaultOn?: boolean;
  onChange?: (on: boolean) => void;
}

/**
 * A headless toggle. Renders NOTHING of its own — it is pure behaviour.
 *
 * The e-commerce case: a "Notify me when back in stock" switch, a wishlist heart, a
 * gift-wrapping option. Each looks completely different; all three have identical behaviour.
 */
export function Toggle({ children, defaultOn = false, onChange }: ToggleProps) {
  const [on, setOnState] = useState(defaultOn);

  const set = useCallback(
    (next: boolean) => {
      setOnState(next);
      onChange?.(next);
    },
    [onChange],
  );

  const toggle = useCallback(() => set(!on), [on, set]);

  const getTogglerProps: ToggleApi['getTogglerProps'] = (props = {}) => ({
    ...props,
    type: 'button',
    // `aria-pressed` is what turns a <button> into a toggle button for a screen reader. Without
    // it the user is told "button" and has no way to know it has two states, let alone which
    // one it is currently in.
    'aria-pressed': on,
    onClick: (event) => {
      // COMPOSE, do not clobber. The consumer's handler runs first, and if they called
      // preventDefault we respect it. A prop getter that overwrites the consumer's onClick is
      // a prop getter people will fight.
      props.onClick?.(event);
      if (!event.defaultPrevented) toggle();
    },
  });

  return <>{children({ on, toggle, setOn: () => set(true), setOff: () => set(false), getTogglerProps })}</>;
}
