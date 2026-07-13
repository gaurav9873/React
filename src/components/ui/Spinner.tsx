import type { ComponentPropsWithRef } from 'react';
import { cn } from '@/lib/cn';

type SpinnerSize = 'sm' | 'md' | 'lg';

export interface SpinnerProps extends ComponentPropsWithRef<'div'> {
  size?: SpinnerSize;
  /**
   * The text announced to screen readers. Pass `''` to suppress the announcement entirely —
   * correct when an ancestor already conveys the busy state (e.g. a button with `aria-busy`),
   * where a second announcement would just be noise.
   */
  label?: string;
}

const SIZES: Record<SpinnerSize, string> = {
  sm: 'size-4 border-2',
  md: 'size-6 border-2',
  lg: 'size-10 border-[3px]',
};

export function Spinner({ size = 'md', label = 'Loading', className, ...props }: SpinnerProps) {
  return (
    // `role="status"` makes this an implicit `aria-live="polite"` region: when the spinner
    // mounts, the sr-only label is announced without stealing focus. A bare spinning <div>
    // is invisible to a screen reader — the user just hears silence and assumes the app hung.
    <div role="status" className={cn('inline-flex', className)} {...props}>
      <span
        aria-hidden="true"
        className={cn(
          'animate-spin rounded-full border-current border-t-transparent opacity-70',
          SIZES[size],
        )}
      />
      {label ? <span className="sr-only">{label}</span> : null}
    </div>
  );
}

export interface FullPageSpinnerProps {
  label?: string;
}

/** Route-level suspense fallback: centred in the viewport, announces itself on mount. */
export function FullPageSpinner({ label = 'Loading page' }: FullPageSpinnerProps) {
  return (
    <div className="flex min-h-[60vh] w-full flex-col items-center justify-center gap-4">
      <Spinner size="lg" label={label} className="text-brand-600 dark:text-brand-400" />
      <p aria-hidden="true" className="text-sm text-slate-500 dark:text-slate-400">
        {label}…
      </p>
    </div>
  );
}
