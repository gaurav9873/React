import { cn } from '@/lib/cn';
import { getPasswordStrength } from '../schema/authSchema';

const BAR_COLORS = [
  'bg-slate-200 dark:bg-slate-700',
  'bg-rose-500',
  'bg-amber-500',
  'bg-lime-500',
  'bg-emerald-500',
] as const;

/**
 * The strength is DERIVED from the password on every render — no `useState`, no
 * `useEffect(() => setStrength(compute(password)), [password])`.
 *
 * That effect-as-derived-state pattern is a bug generator: it renders once with a stale
 * strength, then re-renders with the right one, so the bar always lags the input by a
 * frame. And it is a second source of truth that can drift from the first. If a value can
 * be computed from props, compute it during render. `useMemo` would only be warranted if
 * the computation were expensive — this is a handful of regexes, and memoising it would
 * cost more (in comparison + cache) than it saves.
 */
export function PasswordStrengthMeter({ password }: { password: string }) {
  if (!password) return null;

  const { score, label, hint } = getPasswordStrength(password);

  return (
    <div className="mt-2">
      <div className="flex items-center gap-2">
        <div
          className="flex flex-1 gap-1"
          // The bars are decorative; the meter's value is exposed through the text below
          // and the live region. A progressbar role would announce "25%", which tells a
          // screen-reader user nothing useful about a password.
          aria-hidden="true"
        >
          {[1, 2, 3, 4].map((segment) => (
            <span
              key={segment}
              className={cn(
                'h-1.5 flex-1 rounded-full transition-colors',
                segment <= score ? BAR_COLORS[score] : 'bg-slate-200 dark:bg-slate-700',
              )}
            />
          ))}
        </div>
        <span className="w-16 shrink-0 text-right text-xs font-medium text-slate-600 dark:text-slate-400">
          {label}
        </span>
      </div>

      {/*
        aria-live="polite" and NOT "assertive": the user is mid-typing. An assertive region
        interrupts the screen reader on every keystroke, cutting off the character it was
        announcing — the user literally cannot hear what they are typing. Polite queues the
        update for the next natural pause, which is exactly right for advisory text.
      */}
      <p
        aria-live="polite"
        className="mt-1.5 text-xs text-slate-500 dark:text-slate-400"
      >
        {hint}
      </p>
    </div>
  );
}
