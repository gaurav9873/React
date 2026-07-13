import type { ComponentPropsWithRef, ReactNode } from 'react';
import { cn } from '@/lib/cn';

export interface EmptyStateProps extends ComponentPropsWithRef<'div'> {
  /** Decorative illustration — rendered `aria-hidden`, the title carries the meaning. */
  icon?: ReactNode;
  title: string;
  description?: string;
  /** Usually a <Button>. An empty state without a way out is a dead end. */
  action?: ReactNode;
  /**
   * The heading level. The title is a real heading, not a styled <p> — screen-reader users
   * navigate a page by jumping between headings, and "no products match those filters" is
   * precisely the sentence they need to land on when the grid they expected is missing. A
   * <p> is invisible to that navigation.
   *
   * The level is a prop rather than hard-coded, because the correct one depends on where
   * the empty state sits: inside a section under an <h1> it is an <h2>; nested deeper it is
   * an <h3>. Skipping levels (h1 → h4) breaks the document outline, so the caller — which
   * is the only thing that knows its own depth — decides.
   */
  as?: 'h2' | 'h3' | 'h4';
}

export function EmptyState({
  icon,
  title,
  description,
  action,
  as: Heading = 'h2',
  className,
  ...props
}: EmptyStateProps) {
  return (
    <div
      className={cn(
        'flex flex-col items-center justify-center gap-3 rounded-xl border border-dashed',
        'border-slate-300 bg-white/50 px-6 py-14 text-center',
        'dark:border-slate-700 dark:bg-slate-900/50',
        className,
      )}
      {...props}
    >
      {icon && (
        // The icon restates the title in pictures. Announcing it would be a duplicate, so
        // it is hidden and the heading below does the talking.
        <div
          aria-hidden="true"
          className="flex size-12 items-center justify-center rounded-full bg-slate-100 text-slate-400 dark:bg-slate-800 dark:text-slate-500 [&_svg]:size-6"
        >
          {icon}
        </div>
      )}

      <div className="flex max-w-sm flex-col gap-1.5">
        <Heading className="text-base font-semibold text-slate-900 dark:text-slate-100">
          {title}
        </Heading>
        {description && (
          <p className="text-sm leading-relaxed text-slate-500 dark:text-slate-400">
            {description}
          </p>
        )}
      </div>

      {action && <div className="mt-2">{action}</div>}
    </div>
  );
}
