import { useEffect, useLayoutEffect, useRef } from 'react';

/**
 * The shared accessibility machinery behind Modal and Drawer.
 *
 * Modal and Drawer differ only in how they *look* and where they slide in from. Everything
 * that makes them correct — Escape, the focus trap, focus restoration, the scroll lock — is
 * identical, and identical code that gets copy-pasted is code where one copy quietly rots.
 * Both components consume this hook so there is exactly one implementation to get right.
 */

const FOCUSABLE_SELECTOR = [
  'a[href]',
  'button:not([disabled])',
  'input:not([disabled]):not([type="hidden"])',
  'select:not([disabled])',
  'textarea:not([disabled])',
  '[tabindex]:not([tabindex="-1"])',
].join(',');

function getFocusable(container: HTMLElement): HTMLElement[] {
  return Array.from(container.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR)).filter(
    // `querySelectorAll` happily returns elements inside a `display:none` branch (a collapsed
    // accordion panel in the dialog, say). `offsetParent === null` is the cheap way to drop
    // them; focusing one is a no-op and the Tab cycle would appear to "stick".
    (el) => el.offsetParent !== null || el === document.activeElement,
  );
}

export interface UseDialogA11yOptions {
  isOpen: boolean;
  onClose: () => void;
  /** The dialog panel. Focus is trapped inside it. */
  panelRef: React.RefObject<HTMLElement | null>;
}

export function useDialogA11y({ isOpen, onClose, panelRef }: UseDialogA11yOptions) {
  // Where focus was before we opened, so we can put it back. A ref, not state: changing it
  // must never trigger a render, and we need the value to survive across the close.
  const restoreFocusRef = useRef<HTMLElement | null>(null);

  // Keeps the Escape/Tab listener from being torn down and re-attached on every render just
  // because the parent passed a fresh inline `onClose` arrow.
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  /**
   * `useLayoutEffect`, not `useEffect`, for the scroll lock.
   *
   * `useEffect` runs *after* the browser has painted. On open, the dialog would be painted
   * once with the page still scrollable — and because locking the scroll adds/removes the
   * scrollbar gutter, the entire page visibly jumps sideways a frame after the dialog
   * appears. `useLayoutEffect` runs synchronously after the DOM mutation and before paint,
   * so the very first frame the user sees is already correct. That is the whole rule:
   * layout effects are for mutations whose intermediate state would be *visible*.
   */
  useLayoutEffect(() => {
    if (!isOpen) return;

    const { body, documentElement } = document;

    // Read the previous value instead of assuming it was the default. Blindly restoring to
    // `overflow: ''` on close is a real bug: if a Drawer opens a Modal, the Modal's cleanup
    // would unlock the page while the Drawer is still open, and the page scrolls behind it.
    // Saving and restoring the exact prior value makes nesting compose correctly.
    const previousOverflow = body.style.overflow;
    const previousPaddingRight = body.style.paddingRight;

    // Removing the scrollbar reflows the page narrower. Padding the body by exactly the
    // scrollbar's width holds the layout still — without this, every fixed header on the
    // page shifts right by ~15px the instant a modal opens.
    const scrollbarWidth = window.innerWidth - documentElement.clientWidth;

    body.style.overflow = 'hidden';
    if (scrollbarWidth > 0) {
      const currentPadding = Number.parseFloat(window.getComputedStyle(body).paddingRight) || 0;
      body.style.paddingRight = `${currentPadding + scrollbarWidth}px`;
    }

    return () => {
      body.style.overflow = previousOverflow;
      body.style.paddingRight = previousPaddingRight;
    };
  }, [isOpen]);

  /** Save the trigger, move focus in on open, hand it back on close. */
  useEffect(() => {
    if (!isOpen) return;

    restoreFocusRef.current =
      document.activeElement instanceof HTMLElement ? document.activeElement : null;

    const panel = panelRef.current;
    if (panel) {
      // Prefer the first genuinely interactive thing (a Close button, the first input); fall
      // back to the panel itself, which carries tabIndex={-1} precisely so it can receive
      // focus when it contains nothing focusable. Focus must land *somewhere* inside the
      // dialog — if it stays on the trigger behind the backdrop, the user's next Tab walks
      // straight into the page they were supposed to be blocked from.
      const [first] = getFocusable(panel);
      (first ?? panel).focus();
    }

    return () => {
      /**
       * Focus restoration. Skipping this is the single most common modal bug.
       *
       * When the dialog unmounts, the element that had focus goes with it. The browser's
       * fallback is to reset focus to <body> — so the keyboard user who pressed "Edit
       * address" halfway down a long checkout page is silently teleported to the very top
       * of the document, and has to Tab through the entire header and nav to get back to
       * where they were. Nothing on screen tells them this happened.
       *
       * Putting focus back on the trigger makes the dialog a round trip: you leave from a
       * place, and you come back to it.
       */
      restoreFocusRef.current?.focus?.();
    };
  }, [isOpen, panelRef]);

  /** Escape to close, and the Tab cycle. */
  useEffect(() => {
    if (!isOpen) return;

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        event.stopPropagation();
        onCloseRef.current();
        return;
      }

      if (event.key !== 'Tab') return;

      const panel = panelRef.current;
      if (!panel) return;

      const focusable = getFocusable(panel);

      // Nothing to tab to: swallow Tab entirely, or focus escapes to the page behind.
      if (focusable.length === 0) {
        event.preventDefault();
        return;
      }

      const first = focusable[0]!;
      const last = focusable[focusable.length - 1]!;
      const active = document.activeElement;

      /**
       * The trap itself. `aria-modal="true"` tells a *screen reader* to ignore the rest of
       * the page, but it does nothing whatsoever to the browser's Tab order — a sighted
       * keyboard user would still Tab straight out of the dialog and into the page behind
       * the backdrop, where they can click things they cannot see. The only fix is to wrap
       * the cycle by hand: Tab off the last element goes to the first, Shift+Tab off the
       * first goes to the last.
       */
      if (event.shiftKey && (active === first || active === panel)) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && active === last) {
        event.preventDefault();
        first.focus();
      }
    }

    // Capture phase: a child that stops propagation of keydown (a combobox eating Escape to
    // close its own popup, say) must not be able to break the dialog's Escape handling.
    document.addEventListener('keydown', handleKeyDown, true);
    return () => document.removeEventListener('keydown', handleKeyDown, true);
  }, [isOpen, panelRef]);
}
