import { Minus, Plus } from 'lucide-react';
import { cn } from '@/lib/cn';

export interface QuantityStepperProps {
  value: number;
  min?: number;
  max?: number;
  onChange: (next: number) => void;
  disabled?: boolean;
  /** Distinguishes multiple steppers on one page ("Quantity for Wireless Mouse"). */
  itemLabel?: string;
  className?: string;
}

export function QuantityStepper({
  value,
  min = 1,
  max = 99,
  onChange,
  disabled = false,
  itemLabel,
  className,
}: QuantityStepperProps) {
  const suffix = itemLabel ? ` for ${itemLabel}` : '';
  const canDecrement = !disabled && value > min;
  const canIncrement = !disabled && value < max;

  // Clamping here (rather than trusting the caller) makes the component safe against a
  // parent that lags a tick behind — a double-click on "+" at the boundary can otherwise
  // push the value past `max` before the disabled state re-renders.
  const step = (delta: number) => onChange(Math.min(max, Math.max(min, value + delta)));

  return (
    <div
      className={cn(
        'inline-flex items-center rounded-xl border border-slate-300 bg-white',
        'dark:border-slate-700 dark:bg-slate-900',
        disabled && 'opacity-50',
        className,
      )}
    >
      <button
        type="button"
        onClick={() => step(-1)}
        disabled={!canDecrement}
        // Without a label this is a button whose only content is a decorative SVG — it
        // announces as "button" and the user has no idea what it does. "Decrease quantity"
        // is the button's *purpose*, which is what an accessible name is for.
        aria-label={`Decrease quantity${suffix}`}
        className={cn(
          'flex size-9 items-center justify-center rounded-l-xl text-slate-600 transition-colors',
          'hover:bg-slate-100 active:bg-slate-200',
          'focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-brand-500',
          'disabled:pointer-events-none disabled:text-slate-300',
          'dark:text-slate-300 dark:hover:bg-slate-800 dark:active:bg-slate-700 dark:disabled:text-slate-700',
        )}
      >
        <Minus aria-hidden="true" className="size-4" />
      </button>

      {/*
        A read-only <output>/text node rather than an <input type="number">. The value is
        only ever changed through the two buttons, and a number input would bring along a
        second set of native spinners, free-text entry to validate, and an empty-string
        state to handle. `aria-live="polite"` means the new quantity is announced after a
        press — otherwise the user hears the button name and gets no confirmation the
        number actually moved.
      */}
      <span
        aria-live="polite"
        aria-atomic="true"
        className="min-w-9 px-1 text-center text-sm font-medium text-slate-900 tabular-nums dark:text-slate-100"
      >
        <span className="sr-only">Quantity{suffix}: </span>
        {value}
      </span>

      <button
        type="button"
        onClick={() => step(1)}
        disabled={!canIncrement}
        aria-label={`Increase quantity${suffix}`}
        className={cn(
          'flex size-9 items-center justify-center rounded-r-xl text-slate-600 transition-colors',
          'hover:bg-slate-100 active:bg-slate-200',
          'focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-brand-500',
          'disabled:pointer-events-none disabled:text-slate-300',
          'dark:text-slate-300 dark:hover:bg-slate-800 dark:active:bg-slate-700 dark:disabled:text-slate-700',
        )}
      >
        <Plus aria-hidden="true" className="size-4" />
      </button>
    </div>
  );
}
