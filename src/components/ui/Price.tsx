import type { ComponentPropsWithRef } from 'react';
import { cn } from '@/lib/cn';
import { formatCurrency, formatDiscount } from '@/lib/format';
import { Badge } from './Badge';

type PriceSize = 'sm' | 'md' | 'lg';

export interface PriceProps extends ComponentPropsWithRef<'div'> {
  /** The price the customer actually pays. */
  value: number;
  /** The "was" price. Only shown when it is genuinely higher than `value`. */
  compareAt?: number | null;
  size?: PriceSize;
}

const CURRENT_SIZES: Record<PriceSize, string> = {
  sm: 'text-sm',
  md: 'text-base',
  lg: 'text-2xl',
};

const COMPARE_SIZES: Record<PriceSize, string> = {
  sm: 'text-xs',
  md: 'text-sm',
  lg: 'text-base',
};

export function Price({ value, compareAt, size = 'md', className, ...props }: PriceProps) {
  // formatDiscount already guards `compareAt > value`, so a stale/equal compareAt from the
  // API degrades to "no discount" rather than rendering a nonsensical "-0% off".
  const discount = formatDiscount(value, compareAt ?? null);
  const hasDiscount = discount > 0;

  return (
    <div className={cn('flex flex-wrap items-baseline gap-2', className)} {...props}>
      <span
        className={cn(
          'font-semibold text-slate-900 tabular-nums dark:text-slate-100',
          CURRENT_SIZES[size],
        )}
      >
        {formatCurrency(value)}
      </span>

      {hasDiscount && compareAt != null && (
        <>
          {/*
            <s> (not a `line-through` class on a <span>) because the strikethrough is
            *semantic* here — this price is no longer accurate. Some screen readers announce
            the <s> boundary; a CSS-only strikethrough is invisible to all of them, and the
            user would hear two prices back to back with no idea which one they pay.
            The sr-only prefix removes the last of that ambiguity.
          */}
          {/*
            slate-500, not slate-400. `text-slate-400` (#94a3b8) on white is a 2.8:1
            contrast ratio — it fails WCAG AA (4.5:1 for normal text) and the axe run in
            the Storybook a11y addon fails the build on it. "It's only the old price, it's
            *meant* to look faded" is not a defence: a low-vision user still has to read
            it to understand the discount. slate-500 (#64748b) clears AA at 4.76:1 and is
            still visibly de-emphasised.

            This is the single most common contrast bug in real design systems — muted
            secondary text pushed one step too light because it looked nicer on the
            designer's calibrated monitor.
          */}
          <s className={cn('text-slate-500 tabular-nums dark:text-slate-400', COMPARE_SIZES[size])}>
            <span className="sr-only">Was </span>
            {formatCurrency(compareAt)}
          </s>

          <Badge variant="success" size={size === 'lg' ? 'md' : 'sm'}>
            {discount}% off
          </Badge>
        </>
      )}
    </div>
  );
}
