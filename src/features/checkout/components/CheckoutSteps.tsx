import { Check } from 'lucide-react';
import { cn } from '@/lib/cn';

export type CheckoutStep = 'address' | 'review' | 'confirmation';

const STEPS: Array<{ id: CheckoutStep; label: string }> = [
  { id: 'address', label: 'Shipping address' },
  { id: 'review', label: 'Review order' },
  { id: 'confirmation', label: 'Confirmation' },
];

interface CheckoutStepsProps {
  current: CheckoutStep;
}

/**
 * An accessible step indicator.
 *
 * The markup is an ordered list inside a <nav>, because that is what this IS: an ordered
 * sequence of destinations. A row of <div>s conveys nothing to a screen reader; a list
 * announces "list, 3 items" and gives the user their position.
 *
 * `aria-current="step"` is the load-bearing attribute. Colour alone marks the active step
 * for sighted users; `aria-current` is the same information exposed to assistive tech, and
 * "step" is the specific token for exactly this widget (vs "page" for nav links). Without
 * it, all three steps read identically and the user has no idea where they are.
 *
 * The completed steps also get a visually-hidden "completed" so the check mark — which is
 * `aria-hidden` decoration — is not the only thing carrying that meaning.
 */
export function CheckoutSteps({ current }: CheckoutStepsProps) {
  const currentIndex = STEPS.findIndex((step) => step.id === current);

  return (
    <nav aria-label="Checkout progress">
      <ol className="flex items-center gap-2 sm:gap-4">
        {STEPS.map((step, index) => {
          const isComplete = index < currentIndex;
          const isCurrent = index === currentIndex;

          return (
            <li key={step.id} className="flex flex-1 items-center gap-2 sm:gap-3">
              <span
                aria-current={isCurrent ? 'step' : undefined}
                className="flex min-w-0 items-center gap-2"
              >
                <span
                  aria-hidden="true"
                  className={cn(
                    'flex size-8 shrink-0 items-center justify-center rounded-full border text-sm font-semibold transition',
                    isComplete && 'border-indigo-600 bg-indigo-600 text-white',
                    isCurrent &&
                      'border-indigo-600 text-indigo-600 dark:border-indigo-400 dark:text-indigo-400',
                    !isComplete &&
                      !isCurrent &&
                      'border-slate-300 text-slate-400 dark:border-slate-700 dark:text-slate-500',
                  )}
                >
                  {isComplete ? <Check className="size-4" /> : index + 1}
                </span>

                <span
                  className={cn(
                    'truncate text-sm font-medium',
                    isCurrent
                      ? 'text-slate-900 dark:text-slate-100'
                      : 'text-slate-500 dark:text-slate-400',
                  )}
                >
                  {step.label}
                  {isComplete && <span className="sr-only"> (completed)</span>}
                </span>
              </span>

              {index < STEPS.length - 1 && (
                <span
                  aria-hidden="true"
                  className={cn(
                    'hidden h-px flex-1 sm:block',
                    isComplete ? 'bg-indigo-600' : 'bg-slate-200 dark:bg-slate-800',
                  )}
                />
              )}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
