import { useId, useRef } from 'react';
import type { ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { X } from 'lucide-react';
import { cn } from '@/lib/cn';
import { useDialogA11y } from './useDialogA11y';

export interface DrawerProps {
  isOpen: boolean;
  onClose: () => void;
  title: string;
  description?: string;
  /** Which edge it slides in from. 'right' for the cart, 'left' for mobile filters. */
  side?: 'left' | 'right';
  children?: ReactNode;
  /** Sticky footer — the cart's subtotal + Checkout button lives here. */
  footer?: ReactNode;
  className?: string;
}

/**
 * A Drawer is a Modal that arrives from the side.
 *
 * That is not a joke — it is the design. Both are `role="dialog"` + `aria-modal`, both must
 * trap focus, both must close on Escape, both must lock body scroll, both must restore focus
 * to their trigger, and both must portal out to <body> to escape ancestor stacking contexts.
 * All of that lives in `useDialogA11y`; the only thing this file adds is the geometry.
 *
 * Sharing the machinery is the point. A cart drawer that forgets focus restoration is just
 * as broken as a modal that does, and it is exactly the kind of thing that gets fixed in one
 * component and not the other when the code is duplicated. See Modal.tsx for the full
 * write-up on the portal and the events-bubble-through-the-React-tree gotcha; it applies
 * here identically.
 */
export function Drawer({
  isOpen,
  onClose,
  title,
  description,
  side = 'right',
  children,
  footer,
  className,
}: DrawerProps) {
  const panelRef = useRef<HTMLDivElement>(null);
  const id = useId();
  const titleId = `${id}-title`;
  const descriptionId = `${id}-description`;

  useDialogA11y({ isOpen, onClose, panelRef });

  if (!isOpen) return null;

  return createPortal(
    <div className="fixed inset-0 z-50">
      {/* Sibling backdrop, so a click on the panel is not also a click on the backdrop. */}
      <div
        aria-hidden="true"
        onClick={onClose}
        className="absolute inset-0 bg-slate-950/60 backdrop-blur-sm"
      />

      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={description ? descriptionId : undefined}
        tabIndex={-1}
        className={cn(
          'absolute inset-y-0 flex w-full max-w-md flex-col bg-white shadow-2xl',
          'ring-1 ring-slate-900/5 dark:bg-slate-900 dark:ring-white/10',
          side === 'right'
            ? 'right-0'
            : 'left-0',
          className,
        )}
      >
        <div className="flex items-start justify-between gap-4 border-b border-slate-200 px-5 py-4 dark:border-slate-800">
          <div className="flex flex-col gap-1">
            <h2 id={titleId} className="text-base font-semibold text-slate-900 dark:text-slate-100">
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
            aria-label="Close panel"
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
          <div className="border-t border-slate-200 bg-slate-50/60 px-5 py-4 dark:border-slate-800 dark:bg-slate-950/40">
            {footer}
          </div>
        )}
      </div>
    </div>,
    document.body,
  );
}
