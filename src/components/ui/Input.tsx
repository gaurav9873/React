import { useId } from 'react';
import type { ComponentPropsWithRef, ReactNode } from 'react';
import { cn } from '@/lib/cn';

export interface InputProps extends ComponentPropsWithRef<'input'> {
  label: string;
  /** When present the field is marked invalid and this message is announced. */
  error?: string;
  /** Persistent helper text ("At least 8 characters"). Announced alongside the value. */
  hint?: string;
  leftIcon?: ReactNode;
}

export function Input({
  label,
  error,
  hint,
  required,
  leftIcon,
  className,
  id: idProp,
  ...props
}: InputProps) {
  /**
   * `useId()` — not `Math.random()`, not an array index.
   *
   *  - Random ids differ between the server render and the client hydration, so React
   *    throws a hydration mismatch and, worse, the `for`/`id` pair can end up broken.
   *  - Index-based ids ("input-0") collide the moment two forms render on one page, and a
   *    duplicate `id` means `<label for>` silently binds to the *first* match — the wrong
   *    field. `useId` is stable across renders, unique per component instance, and
   *    SSR-safe by construction.
   */
  const generatedId = useId();
  const id = idProp ?? `${generatedId}-input`;
  const errorId = `${generatedId}-error`;
  const hintId = `${generatedId}-hint`;

  /**
   * This is the load-bearing line of the whole component.
   *
   * Visually, the red text under the box *is* the error — proximity does the work. A screen
   * reader has no proximity: focus lands on the input and it reads the accessible name and
   * value, then stops. The error text is just some other paragraph somewhere on the page,
   * and the user is told nothing. `aria-describedby` is the only thing that welds the two
   * together, so the description is read out as part of the field itself.
   *
   * It takes a *space-separated list* of ids, which is why hint and error can both be
   * attached — the user hears "At least 8 characters. Password is too short."
   * We filter out the ids of elements we did not render: pointing `aria-describedby` at a
   * non-existent id is a dangling reference and some AT will announce nothing at all.
   */
  const describedBy = [hint ? hintId : null, error ? errorId : null].filter(Boolean).join(' ');

  return (
    <div className="flex w-full flex-col gap-1.5">
      <label
        htmlFor={id}
        className="text-sm font-medium text-slate-700 dark:text-slate-300"
      >
        {label}
        {required && (
          <span className="ml-0.5 text-red-600 dark:text-red-400" aria-hidden="true">
            *
          </span>
        )}
      </label>

      <div className="relative">
        {leftIcon && (
          <span
            aria-hidden="true"
            className="pointer-events-none absolute inset-y-0 left-3 flex items-center text-slate-400 dark:text-slate-500"
          >
            {leftIcon}
          </span>
        )}
        <input
          id={id}
          required={required}
          // `aria-invalid` is what flips the field into the "invalid" state in the a11y tree.
          // Red border alone is (a) invisible to AT and (b) fails WCAG 1.4.1 (colour as the
          // sole carrier of meaning) even for sighted users.
          aria-invalid={error ? true : undefined}
          aria-describedby={describedBy || undefined}
          className={cn(
            'w-full rounded-xl border bg-white px-3 py-2 text-sm text-slate-900 shadow-xs',
            'transition-colors duration-150 placeholder:text-slate-400',
            'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-500',
            'disabled:cursor-not-allowed disabled:bg-slate-50 disabled:text-slate-500',
            'dark:bg-slate-900 dark:text-slate-100 dark:placeholder:text-slate-500 dark:disabled:bg-slate-800',
            leftIcon && 'pl-9',
            error
              ? 'border-red-500 dark:border-red-500'
              : 'border-slate-300 hover:border-slate-400 dark:border-slate-700 dark:hover:border-slate-600',
            className,
          )}
          {...props}
        />
      </div>

      {hint && !error && (
        <p id={hintId} className="text-xs text-slate-500 dark:text-slate-400">
          {hint}
        </p>
      )}

      {error && (
        // `role="alert"` = an assertive live region. When a validation error appears *after*
        // the user has already moved on (e.g. on submit), `aria-describedby` alone would not
        // re-announce it — the user is no longer on the field. `role="alert"` interrupts and
        // says it immediately. The two mechanisms cover the two moments: `role="alert"` for
        // "it just appeared", `aria-describedby` for "you came back to this field".
        <p
          id={errorId}
          role="alert"
          className="text-xs font-medium text-red-600 dark:text-red-400"
        >
          {error}
        </p>
      )}
    </div>
  );
}
