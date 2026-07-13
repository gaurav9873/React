import type { ComponentPropsWithRef } from 'react';
import { cn } from '@/lib/cn';

export type SkeletonProps = ComponentPropsWithRef<'div'>;

/**
 * A skeleton is a *visual* placeholder and nothing else, so it is `aria-hidden`.
 *
 * Why that matters: without it, a screen reader walks into a grid of twelve empty boxes and
 * announces twelve meaningless blank groups — worse than silence, because the user now
 * believes the page has loaded and is empty. The loading state must instead be announced
 * exactly once, from a live region elsewhere:
 *
 *   <div role="status" className="sr-only">Loading products</div>
 *   <div aria-hidden><ProductCardSkeleton /> × 12</div>
 *
 * Hidden pixels, one spoken sentence.
 */
export function Skeleton({ className, ...props }: SkeletonProps) {
  return (
    <div
      aria-hidden="true"
      className={cn(
        'animate-pulse rounded-xl bg-slate-200/80 dark:bg-slate-800',
        className,
      )}
      {...props}
    />
  );
}

export interface SkeletonTextProps extends ComponentPropsWithRef<'div'> {
  /** Number of shimmering lines. The last one is short, the way a real paragraph ends. */
  lines?: number;
}

export function SkeletonText({ lines = 3, className, ...props }: SkeletonTextProps) {
  return (
    <div aria-hidden="true" className={cn('flex flex-col gap-2', className)} {...props}>
      {Array.from({ length: lines }, (_, i) => (
        <Skeleton
          key={i}
          className={cn('h-3.5 rounded-md', i === lines - 1 ? 'w-2/3' : 'w-full')}
        />
      ))}
    </div>
  );
}

export type ProductCardSkeletonProps = ComponentPropsWithRef<'div'>;

/**
 * Mirrors the real ProductCard's geometry. Matching the layout is the whole point: a
 * skeleton whose boxes are the wrong size causes a layout shift the moment data lands,
 * which is exactly the CLS the skeleton was supposed to prevent.
 */
export function ProductCardSkeleton({ className, ...props }: ProductCardSkeletonProps) {
  return (
    <div
      aria-hidden="true"
      className={cn(
        'flex flex-col gap-3 rounded-xl border border-slate-200 bg-white p-3 dark:border-slate-800 dark:bg-slate-900',
        className,
      )}
      {...props}
    >
      <Skeleton className="aspect-square w-full" />
      <Skeleton className="h-4 w-4/5 rounded-md" />
      <Skeleton className="h-3 w-2/5 rounded-md" />
      <div className="flex items-center justify-between pt-1">
        <Skeleton className="h-5 w-20 rounded-md" />
        <Skeleton className="h-8 w-8 rounded-lg" />
      </div>
    </div>
  );
}
