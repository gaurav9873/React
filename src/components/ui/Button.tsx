import type { ComponentPropsWithRef, ReactNode } from 'react';
import { cn } from '@/lib/cn';
import { Spinner } from './Spinner';

type ButtonVariant = 'primary' | 'secondary' | 'outline' | 'ghost' | 'danger';
type ButtonSize = 'sm' | 'md' | 'lg';

/**
 * `ComponentPropsWithRef<'button'>` (rather than a hand-written prop list) is what lets
 * `type="submit"`, `form`, `onKeyDown`, `data-*`, `aria-*` … all pass through untouched.
 * A design-system button that swallows native attributes is a button people work around.
 *
 * In React 19 `ref` is a plain prop, so `ComponentPropsWithRef` already carries it and no
 * `forwardRef` wrapper is needed. Pre-19 you had to write
 * `forwardRef<HTMLButtonElement, Props>((props, ref) => …)` — the ref was passed out-of-band
 * as a second argument because `ref` was stripped from `props` by the element factory.
 */
export interface ButtonProps extends ComponentPropsWithRef<'button'> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  /** Swaps the leading icon for a spinner and blocks interaction. */
  isLoading?: boolean;
  fullWidth?: boolean;
  leftIcon?: ReactNode;
  rightIcon?: ReactNode;
}

const VARIANTS: Record<ButtonVariant, string> = {
  primary:
    'bg-brand-600 text-white shadow-sm hover:bg-brand-700 active:bg-brand-800 ' +
    'dark:bg-brand-500 dark:hover:bg-brand-400 dark:active:bg-brand-600 dark:text-slate-950',
  secondary:
    'bg-slate-900 text-white shadow-sm hover:bg-slate-800 active:bg-slate-700 ' +
    'dark:bg-slate-100 dark:text-slate-900 dark:hover:bg-white',
  outline:
    'border border-slate-300 bg-white text-slate-900 shadow-xs hover:bg-slate-50 active:bg-slate-100 ' +
    'dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 dark:hover:bg-slate-800',
  ghost:
    'text-slate-700 hover:bg-slate-100 active:bg-slate-200 ' +
    'dark:text-slate-300 dark:hover:bg-slate-800 dark:active:bg-slate-700',
  danger:
    'bg-red-600 text-white shadow-sm hover:bg-red-700 active:bg-red-800 ' +
    'dark:bg-red-600 dark:hover:bg-red-500',
};

const SIZES: Record<ButtonSize, string> = {
  sm: 'h-8 gap-1.5 px-3 text-xs',
  md: 'h-10 gap-2 px-4 text-sm',
  lg: 'h-12 gap-2.5 px-6 text-base',
};

const SPINNER_SIZE: Record<ButtonSize, 'sm' | 'md'> = { sm: 'sm', md: 'sm', lg: 'md' };

export function Button({
  variant = 'primary',
  size = 'md',
  isLoading = false,
  fullWidth = false,
  leftIcon,
  rightIcon,
  disabled,
  className,
  children,
  type = 'button',
  ...props
}: ButtonProps) {
  // A `<button>` with no explicit `type` inside a `<form>` defaults to `type="submit"` and
  // will silently submit it. Defaulting to "button" makes the safe case the default and
  // forces submit buttons to say so.
  const isDisabled = disabled || isLoading;

  return (
    <button
      type={type}
      // The `disabled` *attribute* is the right call here because this button genuinely
      // cannot be actioned: it removes it from the tab order and from the a11y tree's
      // interactive surface. The trade-off, and the thing to be careful about: a disabled
      // element is not focusable, so a screen-reader user tabbing through a form will
      // never land on it and never hear why it is unavailable. For a button whose disabled
      // state carries information the user must discover ("Checkout — fix 2 errors first"),
      // the correct pattern is the opposite: keep it enabled and focusable, mark it
      // `aria-disabled="true"`, and no-op the handler — that keeps it in the tab order so
      // the reason is reachable. We use real `disabled` here because a loading button's
      // state is already announced via `aria-busy` on a live element the user just pressed
      // (focus stays on it), so nothing is lost by it dropping out of the tab order.
      disabled={isDisabled}
      // `aria-busy` tells assistive tech "this control is working, don't panic that nothing
      // happened yet" — the spinner alone is a purely visual signal.
      aria-busy={isLoading || undefined}
      className={cn(
        'relative inline-flex shrink-0 items-center justify-center rounded-xl font-medium',
        'transition-colors duration-150 select-none',
        'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-500',
        'disabled:pointer-events-none disabled:opacity-50',
        VARIANTS[variant],
        SIZES[size],
        fullWidth && 'w-full',
        className,
      )}
      {...props}
    >
      {isLoading ? (
        // The spinner is decorative *here*: `aria-busy` on the button already conveys the
        // state, so a second "Loading" announcement would be noise. Spinner's own sr-only
        // label is suppressed by passing an empty label.
        <Spinner size={SPINNER_SIZE[size]} label="" className="text-current" />
      ) : (
        leftIcon && (
          <span aria-hidden="true" className="inline-flex shrink-0">
            {leftIcon}
          </span>
        )
      )}
      {children}
      {!isLoading && rightIcon && (
        <span aria-hidden="true" className="inline-flex shrink-0">
          {rightIcon}
        </span>
      )}
    </button>
  );
}
