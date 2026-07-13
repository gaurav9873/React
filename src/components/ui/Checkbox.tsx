import { useId } from 'react';
import type { ComponentPropsWithRef } from 'react';
import { cn } from '@/lib/cn';

export interface CheckboxProps extends Omit<ComponentPropsWithRef<'input'>, 'type'> {
  label: string;
  /** Secondary text under the label ("We'll email you about your order only"). */
  description?: string;
  error?: string;
}

/**
 * A real `<input type="checkbox">`, styled — not a `<div role="checkbox">`. The native input
 * gives us Space-to-toggle, form participation, the indeterminate state and the correct
 * announcement for free. The styling trick is `appearance-none` + a drawn checkmark, which
 * keeps the element itself (and therefore its focus/keyboard behaviour) intact.
 *
 * Same a11y contract as Input: see Input.tsx for the `useId` / `aria-describedby` reasoning.
 */
export function Checkbox({
  label,
  description,
  error,
  className,
  id: idProp,
  disabled,
  ...props
}: CheckboxProps) {
  const generatedId = useId();
  const id = idProp ?? `${generatedId}-checkbox`;
  const errorId = `${generatedId}-error`;
  const descriptionId = `${generatedId}-description`;
  const describedBy = [description ? descriptionId : null, error ? errorId : null]
    .filter(Boolean)
    .join(' ');

  return (
    <div className="flex flex-col gap-1.5">
      <div className="flex items-start gap-2.5">
        <input
          id={id}
          type="checkbox"
          disabled={disabled}
          aria-invalid={error ? true : undefined}
          aria-describedby={describedBy || undefined}
          className={cn(
            'peer mt-0.5 size-4 shrink-0 appearance-none rounded-[5px] border bg-white',
            'transition-colors duration-150',
            // The checkmark is a background SVG rather than a child element, because a
            // native <input> is a void element and cannot have children.
            'checked:border-brand-600 checked:bg-brand-600',
            "checked:bg-[url(\"data:image/svg+xml;charset=utf-8,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 16 16' fill='none' stroke='white' stroke-width='2.5' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='M13 4.5 6.5 11.5 3 8'/%3E%3C/svg%3E\")] checked:bg-contain checked:bg-center checked:bg-no-repeat",
            'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-500',
            'disabled:cursor-not-allowed disabled:opacity-50',
            'dark:bg-slate-900 dark:checked:border-brand-500 dark:checked:bg-brand-500',
            error
              ? 'border-red-500 dark:border-red-500'
              : 'border-slate-300 hover:border-slate-400 dark:border-slate-700 dark:hover:border-slate-600',
            className,
          )}
          {...props}
        />

        {/*
          DISABLED STYLING AND CONTRAST — a genuinely subtle trap, and one the axe run in
          Storybook caught here.

          The obvious way to grey out disabled text is `opacity-50`. But opacity is a
          MULTIPLIER on an already-muted colour: slate-500 at 50% opacity over a white page
          composites to roughly #adb7c5, which is a 1.93:1 contrast ratio. WCAG AA wants
          4.5:1. The text becomes genuinely unreadable for a low-vision user — and "it's
          disabled, it's supposed to look faded" is not a defence, because they still have
          to READ it to understand why the option is unavailable.

          The fix is to express "disabled" with an explicit, still-legible colour rather
          than by fading a legible one. The cursor and the checkbox itself carry the
          affordance; the text does not have to become illegible to prove a point.
        */}
        <div className="flex flex-col gap-0.5">
          {/* Wrapping in <label htmlFor> also makes the *text* a click target — a 16px
              checkbox alone is far under the 24×24 CSS-px minimum of WCAG 2.5.8. */}
          <label
            htmlFor={id}
            className={cn(
              'text-sm leading-snug font-medium select-none',
              disabled
                ? 'cursor-not-allowed text-slate-500 dark:text-slate-400'
                : 'cursor-pointer text-slate-700 dark:text-slate-300',
            )}
          >
            {label}
          </label>

          {description && (
            <p
              id={descriptionId}
              className="text-xs leading-snug text-slate-500 dark:text-slate-400"
            >
              {description}
            </p>
          )}
        </div>
      </div>

      {error && (
        <p id={errorId} role="alert" className="text-xs font-medium text-red-600 dark:text-red-400">
          {error}
        </p>
      )}
    </div>
  );
}
