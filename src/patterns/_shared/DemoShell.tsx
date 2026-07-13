import type { ReactNode } from 'react';
import { cn } from '@/lib/cn';

/**
 * Local layout primitives for the pattern lab.
 *
 * These deliberately live INSIDE `src/patterns/` rather than in `@/components/ui`: they are
 * documentation furniture (a "why this matters" callout, a live metric readout), not part of
 * the product's design system. Shipping them in the shared UI kit would mean every consumer of
 * the kit pays for components that only the demo pages will ever render.
 */

export interface DemoSectionProps {
  title: string;
  children: ReactNode;
  description?: ReactNode;
  className?: string;
}

export function DemoSection({ title, description, children, className }: DemoSectionProps) {
  return (
    <section className={cn('space-y-4', className)}>
      <header className="space-y-1">
        <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">{title}</h3>
        {description ? (
          <p className="text-sm text-slate-600 dark:text-slate-400">{description}</p>
        ) : null}
      </header>
      {children}
    </section>
  );
}

export interface DemoPanelProps {
  title: ReactNode;
  children: ReactNode;
  /** 'good' = the fixed/optimised column, 'bad' = the naive one. Purely a visual cue. */
  tone?: 'neutral' | 'good' | 'bad';
  footer?: ReactNode;
  className?: string;
}

const PANEL_TONES: Record<'neutral' | 'good' | 'bad', string> = {
  neutral: 'border-slate-200 dark:border-slate-800',
  good: 'border-emerald-300 dark:border-emerald-800',
  bad: 'border-red-300 dark:border-red-900',
};

export function DemoPanel({ title, children, tone = 'neutral', footer, className }: DemoPanelProps) {
  return (
    <div
      className={cn(
        'flex flex-col rounded-xl border bg-white dark:bg-slate-900',
        PANEL_TONES[tone],
        className,
      )}
    >
      <div className="border-b border-inherit px-4 py-2.5">
        <h4 className="text-sm font-semibold text-slate-900 dark:text-slate-100">{title}</h4>
      </div>
      <div className="flex-1 px-4 py-3">{children}</div>
      {footer ? (
        <div className="border-t border-inherit px-4 py-2.5 text-xs text-slate-600 dark:text-slate-400">
          {footer}
        </div>
      ) : null}
    </div>
  );
}

/**
 * The live number that makes a performance claim a PROOF rather than an assertion.
 * `tabular-nums` so the readout does not jitter as digits change width.
 */
export interface MetricProps {
  label: string;
  value: ReactNode;
  hint?: string;
  tone?: 'neutral' | 'good' | 'bad';
}

const METRIC_TONES: Record<'neutral' | 'good' | 'bad', string> = {
  neutral: 'text-slate-900 dark:text-slate-100',
  good: 'text-emerald-600 dark:text-emerald-400',
  bad: 'text-red-600 dark:text-red-400',
};

export function Metric({ label, value, hint, tone = 'neutral' }: MetricProps) {
  return (
    <div className="rounded-lg bg-slate-50 px-3 py-2 dark:bg-slate-950/50">
      <dt className="text-[0.6875rem] font-medium uppercase tracking-wide text-slate-500 dark:text-slate-400">
        {label}
      </dt>
      <dd
        className={cn('mt-0.5 text-xl font-semibold tabular-nums', METRIC_TONES[tone])}
        // The whole point of these numbers is that they change while you watch. A screen-reader
        // user gets nothing from a silently mutating <dd>, so announce updates politely.
        aria-live="polite"
      >
        {value}
      </dd>
      {hint ? (
        <p className="mt-0.5 text-[0.6875rem] text-slate-500 dark:text-slate-400">{hint}</p>
      ) : null}
    </div>
  );
}

export function MetricGrid({ children }: { children: ReactNode }) {
  return <dl className="grid grid-cols-2 gap-2 sm:grid-cols-4">{children}</dl>;
}

export interface TakeawayProps {
  children: ReactNode;
  variant?: 'insight' | 'warning';
  title?: string;
}

/** The "so what" box. Every demo ends with one. */
export function Takeaway({ children, variant = 'insight', title }: TakeawayProps) {
  const isWarning = variant === 'warning';
  return (
    <div
      className={cn(
        'rounded-xl border-l-4 px-4 py-3 text-sm',
        isWarning
          ? 'border-l-amber-500 bg-amber-50 text-amber-900 dark:bg-amber-950/30 dark:text-amber-200'
          : 'border-l-brand-500 bg-brand-50 text-brand-900 dark:bg-brand-950/30 dark:text-brand-100',
      )}
    >
      {title ? <p className="mb-1 font-semibold">{title}</p> : null}
      <div className="space-y-1.5 [&_code]:rounded [&_code]:bg-black/10 [&_code]:px-1 [&_code]:py-0.5 [&_code]:font-mono [&_code]:text-xs dark:[&_code]:bg-white/10">
        {children}
      </div>
    </div>
  );
}

/** Two demo panels side by side on desktop, stacked on mobile. */
export function SplitView({ children }: { children: ReactNode }) {
  return <div className="grid gap-4 lg:grid-cols-2">{children}</div>;
}
