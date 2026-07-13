import { cloneElement, useId, useState } from 'react';
import type { ReactElement } from 'react';
import { cn } from '@/lib/cn';

type TooltipSide = 'top' | 'bottom' | 'left' | 'right';

export interface TooltipProps {
  /** The tooltip text. Keep it short — this is a hint, not documentation. */
  content: string;
  /**
   * Exactly one focusable element. The trigger is cloned rather than wrapped so the tooltip
   * adds no extra DOM node between the caller's layout and their button.
   */
  children: ReactElement<{
    'aria-describedby'?: string;
    onFocus?: (e: React.FocusEvent) => void;
    onBlur?: (e: React.FocusEvent) => void;
    onMouseEnter?: (e: React.MouseEvent) => void;
    onMouseLeave?: (e: React.MouseEvent) => void;
  }>;
  side?: TooltipSide;
  className?: string;
}

const SIDES: Record<TooltipSide, string> = {
  top: 'bottom-full left-1/2 -translate-x-1/2 mb-2',
  bottom: 'top-full left-1/2 -translate-x-1/2 mt-2',
  left: 'right-full top-1/2 -translate-y-1/2 mr-2',
  right: 'left-full top-1/2 -translate-y-1/2 ml-2',
};

export function Tooltip({ content, children, side = 'top', className }: TooltipProps) {
  const id = useId();
  const tooltipId = `${id}-tooltip`;
  const [isVisible, setIsVisible] = useState(false);

  const show = () => setIsVisible(true);
  const hide = () => setIsVisible(false);

  /**
   * HOVER *AND* FOCUS. The focus half is the entire point.
   *
   * A hover-only tooltip does not exist for a keyboard user. They Tab to the icon button, the
   * tooltip never fires, and the button's only explanation is information they can never
   * reach — it is functionally invisible to them, and to anyone using a switch, a screen
   * reader, or voice control. It is also invisible on touch, where there is no hover at all.
   * WCAG 2.1.1 is unambiguous: anything achievable with a pointer must be achievable from the
   * keyboard, and that includes revealing a hint.
   *
   * Adding `onFocus`/`onBlur` alongside `onMouseEnter`/`onMouseLeave` is the whole fix, and it
   * costs two lines. This is the single most common a11y bug in tooltip implementations.
   *
   * We compose with any handlers the trigger already had rather than clobbering them — the
   * caller's `onFocus` must still run.
   */
  const trigger = cloneElement(children, {
    // `aria-describedby`, not `aria-labelledby`: the tooltip *supplements* the trigger's
    // name, it does not replace it. On a button already labelled "Add to wishlist", a tooltip
    // saying "Saved items sync across devices" is a description. Using labelledby here would
    // silently rename the button and lose its real label.
    //
    // A tooltip is a description, so it must never be the trigger's ONLY accessible name —
    // an icon-only button still needs its own aria-label, because a description is not
    // guaranteed to be announced by every screen reader in every mode.
    'aria-describedby': isVisible ? tooltipId : undefined,
    onFocus: (e: React.FocusEvent) => {
      children.props.onFocus?.(e);
      show();
    },
    onBlur: (e: React.FocusEvent) => {
      children.props.onBlur?.(e);
      hide();
    },
    onMouseEnter: (e: React.MouseEvent) => {
      children.props.onMouseEnter?.(e);
      show();
    },
    onMouseLeave: (e: React.MouseEvent) => {
      children.props.onMouseLeave?.(e);
      hide();
    },
  });

  return (
    // Escape closes the tooltip without moving focus — WCAG 1.4.13 ("Content on Hover or
    // Focus") requires a dismissal that does not force the user to move the pointer or lose
    // their place. A tooltip covering the thing you were reading, with no way to dismiss it,
    // is a genuine trap for a magnifier user.
    <span
      className="relative inline-flex"
      onKeyDown={(e) => {
        if (e.key === 'Escape') hide();
      }}
    >
      {trigger}

      {isVisible && (
        <span
          id={tooltipId}
          // The role is what tells AT "this is a hint attached to something else" rather than
          // a stray paragraph. Paired with aria-describedby above, it is read out after the
          // trigger's name and role: "Add to wishlist, button, Saved items sync across devices".
          role="tooltip"
          className={cn(
            'absolute z-50 w-max max-w-56 rounded-lg px-2.5 py-1.5',
            'bg-slate-900 text-xs font-medium text-white shadow-lg',
            // Pointer-events off so the tooltip cannot sit between the cursor and the
            // trigger and cause a flicker loop of mouseleave/mouseenter.
            'pointer-events-none',
            'dark:bg-slate-100 dark:text-slate-900',
            SIDES[side],
            className,
          )}
        >
          {content}
        </span>
      )}
    </span>
  );
}
