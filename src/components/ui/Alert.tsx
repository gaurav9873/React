import type { ComponentPropsWithRef, ReactNode } from 'react';
import { CircleAlert, CircleCheck, Info, TriangleAlert, X } from 'lucide-react';
import { cn } from '@/lib/cn';

type AlertVariant = 'info' | 'success' | 'warning' | 'error';

export interface AlertProps extends ComponentPropsWithRef<'div'> {
  variant?: AlertVariant;
  title?: string;
  /** When provided, renders a dismiss button. Omit for alerts the user must not lose. */
  onDismiss?: () => void;
  children?: ReactNode;
}

const VARIANTS: Record<
  AlertVariant,
  { container: string; icon: typeof Info; iconColor: string; title: string }
> = {
  info: {
    container:
      'bg-brand-50 border-brand-200 text-brand-900 dark:bg-brand-950/40 dark:border-brand-800 dark:text-brand-100',
    icon: Info,
    iconColor: 'text-brand-600 dark:text-brand-400',
    title: 'text-brand-900 dark:text-brand-100',
  },
  success: {
    container:
      'bg-emerald-50 border-emerald-200 text-emerald-900 dark:bg-emerald-950/40 dark:border-emerald-800 dark:text-emerald-100',
    icon: CircleCheck,
    iconColor: 'text-emerald-600 dark:text-emerald-400',
    title: 'text-emerald-900 dark:text-emerald-100',
  },
  warning: {
    container:
      'bg-amber-50 border-amber-200 text-amber-900 dark:bg-amber-950/40 dark:border-amber-800 dark:text-amber-100',
    icon: TriangleAlert,
    iconColor: 'text-amber-600 dark:text-amber-400',
    title: 'text-amber-900 dark:text-amber-100',
  },
  error: {
    container:
      'bg-red-50 border-red-200 text-red-900 dark:bg-red-950/40 dark:border-red-800 dark:text-red-100',
    icon: CircleAlert,
    iconColor: 'text-red-600 dark:text-red-400',
    title: 'text-red-900 dark:text-red-100',
  },
};

export function Alert({
  variant = 'info',
  title,
  onDismiss,
  className,
  children,
  ...props
}: AlertProps) {
  const { container, icon: Icon, iconColor, title: titleColor } = VARIANTS[variant];

  /**
   * `role="alert"` vs `role="status"` — the difference is *politeness*, and it is one of the
   * most-misused pairs in ARIA.
   *
   *  - `role="alert"` is an assertive live region. It INTERRUPTS: the screen reader abandons
   *    whatever it was mid-sentence on and reads the alert immediately. That is correct when
   *    the message is time-critical and the user must not act on stale information — a failed
   *    payment, a validation error blocking submit. It is also genuinely rude, and using it
   *    for everything trains users to tune it out.
   *
   *  - `role="status"` is a polite live region. It QUEUES: the message is read once the
   *    reader finishes its current utterance. Correct for "Added to cart", "Saved" —
   *    information the user wants but is not harmed by hearing half a second later.
   *
   * So: error and warning interrupt; info and success wait their turn.
   *
   * Note this only works for content that appears *dynamically*. A live region present in
   * the initial DOM is just read in document order — the region only fires on mutation.
   */
  const role = variant === 'error' || variant === 'warning' ? 'alert' : 'status';

  return (
    <div
      role={role}
      className={cn(
        'flex items-start gap-3 rounded-xl border px-4 py-3 text-sm',
        container,
        className,
      )}
      {...props}
    >
      <Icon aria-hidden="true" className={cn('mt-0.5 size-5 shrink-0', iconColor)} />

      <div className="flex min-w-0 flex-1 flex-col gap-0.5">
        {title && <p className={cn('font-semibold', titleColor)}>{title}</p>}
        {children && <div className="leading-relaxed opacity-90">{children}</div>}
      </div>

      {onDismiss && (
        <button
          type="button"
          onClick={onDismiss}
          // An icon-only button has no accessible name — the SVG is decorative and the
          // element's text content is empty. Without this label a screen reader announces
          // "button" and nothing else.
          aria-label="Dismiss"
          className={cn(
            '-m-1 shrink-0 rounded-lg p-1 opacity-60 transition-opacity',
            'hover:opacity-100 focus-visible:opacity-100',
            'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-current',
          )}
        >
          <X aria-hidden="true" className="size-4" />
        </button>
      )}
    </div>
  );
}
