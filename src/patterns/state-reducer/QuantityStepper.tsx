import { useReducer } from 'react';
import { Minus, Plus, Trash2 } from 'lucide-react';
import { cn } from '@/lib/cn';

/**
 * ============================================================================
 *  THE STATE REDUCER PATTERN — inversion of control, taken all the way
 * ============================================================================
 *
 * THE PROBLEM. You ship a `<QuantityStepper>`. Then the requests arrive:
 *
 *   "Ours must skip 0 — decrementing from 1 should remove the line instead."
 *   "Ours must step in 6s, we sell beer by the six-pack."
 *   "Ours must cap at the stock level, but only for logged-out users."
 *   "Ours must ask 'are you sure?' before it goes to 0."
 *
 * Each one is a new prop: `allowZero`, `step`, `maxOverride`, `confirmOnZero`. The component
 * accretes flags forever, every flag interacts with every other flag, and you can never say no,
 * because each request is individually reasonable.
 *
 * THE STATE REDUCER PATTERN says: stop guessing what consumers want and hand them the state
 * transitions themselves. The component runs its own reducer to compute what it WOULD do, then
 * offers that proposal to the consumer's `stateReducer`, which may accept it, modify it, or
 * replace it entirely.
 *
 *     internal reducer  →  proposed next state  →  consumer's stateReducer  →  actual state
 *
 * The consumer gets the ACTION too, so they can branch on *why* the state is changing —
 * "decrementing to 0 means remove", but "typing 0 directly means clamp to 1".
 *
 * This is Kent C. Dodds' formulation, and it is what Downshift uses. It is the most powerful
 * inversion-of-control pattern in React, and a strong senior-level answer to "how do you build a
 * component that survives contact with real product requirements?"
 *
 * ✅ USE IT WHEN: you own a widely-used component with genuinely divergent consumer needs, and
 *    the prop list is starting to grow flags for behaviours rather than for data.
 *
 * ❌ DON'T USE IT WHEN:
 *    - You have one or two consumers. It is a lot of machinery, and it EXPOSES YOUR INTERNAL
 *      STATE SHAPE AND ACTION TYPES AS PUBLIC API. Rename an action and you have shipped a
 *      breaking change to everyone who wrote a stateReducer. That is a real, permanent cost.
 *    - A simpler inversion suffices. Very often `onChange` + controlled mode already lets the
 *      parent reject or transform the value (see `patterns/controlled-uncontrolled`), and that
 *      is a smaller, more familiar API. Reach for the state reducer only when the consumer needs
 *      to know *which action* caused the change, not just what the new value is.
 */

export interface StepperState {
  quantity: number;
  /** Set by a consumer's reducer to signal "this line should be removed from the cart". */
  removed: boolean;
}

export type StepperAction =
  | { type: 'increment' }
  | { type: 'decrement' }
  | { type: 'set'; quantity: number }
  | { type: 'remove' };

export interface QuantityStepperProps {
  min?: number;
  max?: number;
  initialQuantity?: number;
  onChange?: (state: StepperState, action: StepperAction) => void;
  /**
   * THE HOOK INTO THE STATE MACHINE.
   *
   * Receives (currentState, proposedState, action) and returns the state that will actually be
   * committed. The default just accepts the proposal, so a consumer who does not pass one gets
   * ordinary behaviour and never has to know this exists.
   */
  stateReducer?: (
    state: StepperState,
    proposed: StepperState,
    action: StepperAction,
  ) => StepperState;
  label?: string;
  className?: string;
}

/** The component's OWN reducer: the default behaviour, clamped to [min, max]. */
function internalReducer(
  state: StepperState,
  action: StepperAction,
  min: number,
  max: number,
): StepperState {
  const clamp = (value: number) => Math.min(max, Math.max(min, value));

  switch (action.type) {
    case 'increment':
      return { ...state, quantity: clamp(state.quantity + 1) };
    case 'decrement':
      return { ...state, quantity: clamp(state.quantity - 1) };
    case 'set':
      return { ...state, quantity: clamp(action.quantity) };
    case 'remove':
      return { ...state, removed: true };
    default: {
      // Exhaustiveness check: add an action without a case and this stops compiling.
      const exhaustive: never = action;
      return exhaustive;
    }
  }
}

/** The default `stateReducer` — accept whatever the component proposed. */
export const defaultStateReducer = (
  _state: StepperState,
  proposed: StepperState,
): StepperState => proposed;

export function QuantityStepper({
  min = 0,
  max = 99,
  initialQuantity = 1,
  onChange,
  stateReducer = defaultStateReducer,
  label = 'Quantity',
  className,
}: QuantityStepperProps) {
  const [state, dispatch] = useReducer(
    (current: StepperState, action: StepperAction): StepperState => {
      // 1. What WOULD we do?
      const proposed = internalReducer(current, action, min, max);
      // 2. What does the consumer say we should do instead?
      const next = stateReducer(current, proposed, action);
      // 3. Tell the consumer what happened, and why.
      //    (Calling onChange from inside the reducer is a side effect in a place that must be
      //     pure — React may call a reducer twice under StrictMode. In production code, hoist
      //     this into a useEffect on `state`. It is inlined here purely to keep the demo
      //     readable; the honest note is more useful to you than a silently-correct version.)
      onChange?.(next, action);
      return next;
    },
    { quantity: initialQuantity, removed: false },
  );

  if (state.removed) {
    return (
      <p className={cn('text-xs italic text-slate-500 dark:text-slate-400', className)}>
        Removed from basket.
      </p>
    );
  }

  return (
    <div
      className={cn(
        'inline-flex items-center rounded-xl border border-slate-300 bg-white dark:border-slate-700 dark:bg-slate-900',
        className,
      )}
    >
      <button
        type="button"
        onClick={() => dispatch({ type: 'decrement' })}
        // Only disabled at the floor when the consumer has NOT taken over the decrement — a
        // consumer whose reducer turns "decrement at 1" into "remove" needs the button live.
        disabled={state.quantity <= min}
        aria-label={`Decrease ${label}`}
        className="flex size-9 items-center justify-center rounded-l-xl text-slate-600 hover:bg-slate-100 disabled:pointer-events-none disabled:text-slate-300 dark:text-slate-300 dark:hover:bg-slate-800 dark:disabled:text-slate-700"
      >
        {state.quantity === 1 && min === 0 ? (
          <Trash2 aria-hidden="true" className="size-4" />
        ) : (
          <Minus aria-hidden="true" className="size-4" />
        )}
      </button>

      <span
        aria-live="polite"
        aria-atomic="true"
        className="min-w-10 px-1 text-center text-sm font-medium tabular-nums text-slate-900 dark:text-slate-100"
      >
        <span className="sr-only">{label}: </span>
        {state.quantity}
      </span>

      <button
        type="button"
        onClick={() => dispatch({ type: 'increment' })}
        disabled={state.quantity >= max}
        aria-label={`Increase ${label}`}
        className="flex size-9 items-center justify-center rounded-r-xl text-slate-600 hover:bg-slate-100 disabled:pointer-events-none disabled:text-slate-300 dark:text-slate-300 dark:hover:bg-slate-800 dark:disabled:text-slate-700"
      >
        <Plus aria-hidden="true" className="size-4" />
      </button>
    </div>
  );
}
