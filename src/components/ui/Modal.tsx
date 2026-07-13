import { useId, useRef } from 'react';
import type { ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { X } from 'lucide-react';
import { cn } from '@/lib/cn';
import { useDialogA11y } from './useDialogA11y';

type ModalSize = 'sm' | 'md' | 'lg';

export interface ModalProps {
  isOpen: boolean;
  onClose: () => void;
  title: string;
  /** Optional supporting line, wired to `aria-describedby`. */
  description?: string;
  size?: ModalSize;
  children?: ReactNode;
  /** Usually a right-aligned row of Buttons. */
  footer?: ReactNode;
  className?: string;
}

const SIZES: Record<ModalSize, string> = {
  sm: 'max-w-sm',
  md: 'max-w-lg',
  lg: 'max-w-2xl',
};

export function Modal({
  isOpen,
  onClose,
  title,
  description,
  size = 'md',
  children,
  footer,
  className,
}: ModalProps) {
  const panelRef = useRef<HTMLDivElement>(null);
  const id = useId();
  const titleId = `${id}-title`;
  const descriptionId = `${id}-description`;

  // Escape, focus trap, focus restoration, scroll lock. See useDialogA11y.ts — every one of
  // those has a comment explaining why it is not optional.
  useDialogA11y({ isOpen, onClose, panelRef });

  if (!isOpen) return null;

  /**
   * WHY A PORTAL
   *
   * A modal must sit above everything. Rendered in place, it is at the mercy of every
   * ancestor it happens to have:
   *
   *  - `overflow: hidden` (or `auto`) on any ancestor clips it. A modal opened from inside a
   *    scrollable card gets its bottom half cut off, or worse, becomes scrollable *inside*
   *    the card.
   *  - Any ancestor with `transform`, `filter`, `opacity < 1`, `will-change`, `contain`, or a
   *    non-auto `z-index` on a positioned element creates a new **stacking context**. Inside
   *    one, `z-index: 9999` means "9999 among my siblings" — it cannot climb out. Your modal
   *    renders faithfully at z-index 9999 and still sits behind the sticky header, and no
   *    amount of raising the number fixes it, because the ceiling is the parent's.
   *  - `position: fixed` is not an escape hatch either: a transformed ancestor makes fixed
   *    positioning resolve against *that* ancestor rather than the viewport.
   *
   * `createPortal` renders the DOM nodes as a direct child of <body>, where none of those
   * ancestors exist. The modal's stacking is then only ever relative to the page root.
   *
   * THE PART THAT SURPRISES PEOPLE
   *
   * The portal moves the nodes in the *DOM tree* only. In the **React tree** this component
   * is still exactly where you wrote it — so:
   *
   *  - Context flows in normally (ThemeContext, the router, a form provider: all still work
   *    inside a portal, which is what makes portals usable at all).
   *  - Events **bubble along the React tree, not the DOM tree**. A click inside a modal
   *    portalled to <body> will fire the `onClick` of the React ancestor the <Modal> is
   *    nested under, even though there is no DOM path between them. Open a modal from inside
   *    a clickable card and clicking the modal's OK button also "clicks the card". React
   *    synthesises this deliberately (the portal should behave like a normal child), and it
   *    is the classic gotcha — the fix is `stopPropagation` at the portal's root, not a
   *    different portal.
   */
  return createPortal(
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      {/*
        The backdrop is a sibling, not a parent, of the panel. If the panel were nested
        inside the backdrop, every click on the panel would also be a click on the backdrop
        and we would need `e.stopPropagation()` on the panel to stop it closing — which then
        breaks anything outside relying on those events. Making them siblings means "click
        the backdrop" is literally "click the backdrop", with no propagation games.

        It is aria-hidden and not a <button>: it duplicates Escape and the Close button, so
        exposing it would add a mystery tab stop announcing nothing.
      */}
      <div
        aria-hidden="true"
        onClick={onClose}
        className="absolute inset-0 bg-slate-950/60 backdrop-blur-sm"
      />

      <div
        ref={panelRef}
        role="dialog"
        // Tells assistive tech that everything outside this node is inert — the virtual
        // cursor will not wander into the page behind. It does NOT trap Tab (that is our
        // job, in useDialogA11y) and it does NOT make the background non-clickable.
        aria-modal="true"
        // The dialog's accessible name and description. Without `aria-labelledby` the dialog
        // announces as an unnamed "dialog" and the user has to go hunting for what it is
        // even about.
        aria-labelledby={titleId}
        aria-describedby={description ? descriptionId : undefined}
        // -1 makes the panel programmatically focusable without adding a tab stop, so we
        // have somewhere to put focus when the dialog has no focusable content at all.
        tabIndex={-1}
        className={cn(
          'relative z-10 flex max-h-[85vh] w-full flex-col overflow-hidden rounded-xl',
          'bg-white shadow-2xl ring-1 ring-slate-900/5',
          'dark:bg-slate-900 dark:ring-white/10',
          SIZES[size],
          className,
        )}
      >
        <div className="flex items-start justify-between gap-4 border-b border-slate-200 px-5 py-4 dark:border-slate-800">
          <div className="flex flex-col gap-1">
            <h2
              id={titleId}
              className="text-base font-semibold text-slate-900 dark:text-slate-100"
            >
              {title}
            </h2>
            {description && (
              <p id={descriptionId} className="text-sm text-slate-500 dark:text-slate-400">
                {description}
              </p>
            )}
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close dialog"
            className={cn(
              '-m-1 shrink-0 rounded-lg p-1 text-slate-400 transition-colors',
              'hover:bg-slate-100 hover:text-slate-600',
              'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-500',
              'dark:hover:bg-slate-800 dark:hover:text-slate-200',
            )}
          >
            <X aria-hidden="true" className="size-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-5 py-4 text-sm text-slate-700 dark:text-slate-300">
          {children}
        </div>

        {footer && (
          <div className="flex items-center justify-end gap-2 border-t border-slate-200 bg-slate-50/60 px-5 py-3 dark:border-slate-800 dark:bg-slate-950/40">
            {footer}
          </div>
        )}
      </div>
    </div>,
    document.body,
  );
}
