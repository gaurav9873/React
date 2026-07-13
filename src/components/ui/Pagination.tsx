import { useMemo } from 'react';
import type { ComponentPropsWithRef } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { cn } from '@/lib/cn';

export interface PaginationProps extends Omit<ComponentPropsWithRef<'nav'>, 'onChange'> {
  /** 1-based. */
  page: number;
  totalPages: number;
  onPageChange: (page: number) => void;
  /** How many pages to show either side of the current one. */
  siblingCount?: number;
}

const ELLIPSIS = 'ellipsis' as const;
type PageItem = number | typeof ELLIPSIS;

const range = (start: number, end: number): number[] =>
  Array.from({ length: Math.max(0, end - start + 1) }, (_, i) => start + i);

/**
 * Builds the truncated window: `1 … 4 5 [6] 7 8 … 20`.
 *
 * Extracted as a pure function so the branching is testable without a DOM, and so the
 * component body stays about rendering.
 */
export function getPaginationRange(
  page: number,
  totalPages: number,
  siblingCount: number,
): PageItem[] {
  // first + last + current + 2 siblings + 2 ellipses
  const totalSlots = siblingCount * 2 + 5;

  // Fewer pages than slots: no truncation is possible, show them all. Skipping this guard
  // is the classic bug — you end up rendering `1 … 2 3 4 … 5`, an ellipsis hiding nothing.
  if (totalPages <= totalSlots) return range(1, totalPages);

  const leftSibling = Math.max(page - siblingCount, 1);
  const rightSibling = Math.min(page + siblingCount, totalPages);

  // An ellipsis is only worth rendering if it actually elides something. With `page === 3`
  // the left gap is a single page (2), and `1 … 3` would *hide* page 2 behind a "…" that is
  // wider than the number it replaced. Requiring a gap of ≥ 2 keeps that honest.
  const showLeftEllipsis = leftSibling > 2;
  const showRightEllipsis = rightSibling < totalPages - 1;

  if (!showLeftEllipsis && showRightEllipsis) {
    return [...range(1, 3 + siblingCount * 2), ELLIPSIS, totalPages];
  }

  if (showLeftEllipsis && !showRightEllipsis) {
    return [1, ELLIPSIS, ...range(totalPages - (2 + siblingCount * 2), totalPages)];
  }

  return [1, ELLIPSIS, ...range(leftSibling, rightSibling), ELLIPSIS, totalPages];
}

export function Pagination({
  page,
  totalPages,
  onPageChange,
  siblingCount = 1,
  className,
  ...props
}: PaginationProps) {
  /**
   * `useMemo` here is not cargo-cult. Two reasons, in order of importance:
   *
   *  1. Referential stability. The result is an array; without memoisation every parent
   *     render produces a brand-new array identity, which defeats `React.memo` on anything
   *     downstream and re-runs any effect that depends on it. That is the real cost, and it
   *     is not visible in a profiler as "the loop is slow" — it shows up as unrelated
   *     subtrees re-rendering.
   *
   *  2. The computation itself is cheap, but it runs on every keystroke in the search box
   *     above it. Free is still better than cheap when the dependency list is this small
   *     and this obviously correct.
   *
   * The dependencies are exactly the three inputs, so the memo invalidates precisely when
   * the window can actually change.
   */
  const items = useMemo(
    () => getPaginationRange(page, totalPages, siblingCount),
    [page, totalPages, siblingCount],
  );

  if (totalPages <= 1) return null;

  const isFirst = page <= 1;
  const isLast = page >= totalPages;

  const buttonBase = cn(
    'inline-flex h-9 min-w-9 items-center justify-center rounded-xl px-2 text-sm font-medium',
    'transition-colors duration-150',
    'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-500',
    'disabled:pointer-events-none disabled:opacity-40',
  );

  return (
    <nav aria-label="Pagination" className={cn('flex items-center gap-1', className)} {...props}>
      <button
        type="button"
        onClick={() => onPageChange(page - 1)}
        // Disabled rather than hidden at the bounds: a control that disappears makes the
        // row of buttons shift sideways under the user's cursor/focus. Disabled keeps the
        // layout stable and still communicates "you cannot go back from page 1".
        disabled={isFirst}
        aria-label="Go to previous page"
        className={cn(
          buttonBase,
          'gap-1 pr-3 pl-2 text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800',
        )}
      >
        <ChevronLeft aria-hidden="true" className="size-4" />
        <span className="hidden sm:inline">Previous</span>
      </button>

      <ul className="flex items-center gap-1">
        {items.map((item, index) =>
          item === ELLIPSIS ? (
            <li key={`ellipsis-${index}`} aria-hidden="true">
              {/* Purely visual. The pages it hides are still reachable via prev/next, and
                  announcing "horizontal ellipsis" would tell the user nothing useful. */}
              <span className="inline-flex h-9 w-6 items-end justify-center text-slate-400 dark:text-slate-600">
                …
              </span>
            </li>
          ) : (
            <li key={item}>
              <button
                type="button"
                onClick={() => onPageChange(item)}
                // `aria-current="page"` is the *only* thing that tells a screen-reader user
                // which page they are on — the brand-600 fill is invisible to them. It also
                // beats `aria-selected` here, which belongs to tabs/listbox, not navigation.
                aria-current={item === page ? 'page' : undefined}
                aria-label={`Go to page ${item}`}
                className={cn(
                  buttonBase,
                  item === page
                    ? 'bg-brand-600 text-white shadow-sm hover:bg-brand-700 dark:bg-brand-500 dark:text-slate-950'
                    : 'text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800',
                )}
              >
                {item}
              </button>
            </li>
          ),
        )}
      </ul>

      <button
        type="button"
        onClick={() => onPageChange(page + 1)}
        disabled={isLast}
        aria-label="Go to next page"
        className={cn(
          buttonBase,
          'gap-1 pr-2 pl-3 text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800',
        )}
      >
        <span className="hidden sm:inline">Next</span>
        <ChevronRight aria-hidden="true" className="size-4" />
      </button>
    </nav>
  );
}
