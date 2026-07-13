import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useReducer,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { Button } from '@/components/ui';
import { DemoPanel, DemoSection, Metric, MetricGrid, SplitView, Takeaway } from '../_shared/DemoShell';
import { SMALL_CATALOGUE, formatPrice } from '../_shared/demoData';

/* ================================================================== */
/* useContext                                                          */
/* ================================================================== */

interface StoreSettings {
  currency: string;
  freeShippingOver: number;
}

/**
 * Default value = `undefined`, and a hook that throws.
 *
 * The alternative — `createContext({ currency: 'GBP', … })` — means a component rendered OUTSIDE
 * the provider silently gets the default and looks like it works. You then spend an afternoon
 * wondering why the currency never changes. Fail loudly, at the point of the mistake.
 */
const SettingsContext = createContext<StoreSettings | undefined>(undefined);
SettingsContext.displayName = 'SettingsContext';

function useSettings(): StoreSettings {
  const context = useContext(SettingsContext);
  if (!context) throw new Error('useSettings must be used inside <SettingsProvider>');
  return context;
}

function SettingsProvider({ children }: { children: ReactNode }) {
  const [currency, setCurrency] = useState('GBP');

  // Memoized: an object literal here would be a new reference every render, re-rendering every
  // consumer. See patterns/performance/ContextSplitDemo for the full story.
  const value = useMemo<StoreSettings>(
    () => ({ currency, freeShippingOver: currency === 'GBP' ? 40 : 50 }),
    [currency],
  );

  return (
    <SettingsContext.Provider value={value}>
      <Button
        size="sm"
        variant="outline"
        className="mb-3"
        onClick={() => setCurrency((c) => (c === 'GBP' ? 'USD' : 'GBP'))}
      >
        Switch currency
      </Button>
      {children}
    </SettingsContext.Provider>
  );
}

/** A consumer three levels deep — no prop drilling. That is the entire value proposition. */
function DeepChild() {
  const { currency, freeShippingOver } = useSettings();
  return (
    <p className="text-sm text-slate-700 dark:text-slate-300">
      Free shipping over{' '}
      <strong className="tabular-nums">
        {currency === 'GBP' ? '£' : '$'}
        {freeShippingOver}
      </strong>
    </p>
  );
}

function ContextDemo() {
  return (
    <DemoPanel
      title="useContext — dependency injection, not state management"
      footer="DeepChild reads the settings without a single prop being threaded through its two ancestors."
    >
      <SettingsProvider>
        <div className="rounded-lg border border-dashed border-slate-300 p-2 dark:border-slate-700">
          <p className="mb-1 text-[0.6875rem] text-slate-400">&lt;Layout&gt;</p>
          <div className="rounded-lg border border-dashed border-slate-300 p-2 dark:border-slate-700">
            <p className="mb-1 text-[0.6875rem] text-slate-400">&lt;Sidebar&gt;</p>
            <DeepChild />
          </div>
        </div>
      </SettingsProvider>
      <p className="mt-2 text-xs text-slate-500">
        Context solves <em>prop drilling</em>. It does not solve <em>state management</em> — it has
        no selectors, so every consumer re-renders on every value change.
      </p>
    </DemoPanel>
  );
}

/* ================================================================== */
/* useReducer                                                          */
/* ================================================================== */

interface CartLine {
  id: number;
  title: string;
  price: number;
  quantity: number;
}

interface CartState {
  lines: CartLine[];
  discount: number;
}

type CartAction =
  | { type: 'add'; product: (typeof SMALL_CATALOGUE)[number] }
  | { type: 'remove'; id: number }
  | { type: 'setQuantity'; id: number; quantity: number }
  | { type: 'applyDiscount'; percent: number }
  | { type: 'clear' };

/**
 * WHEN useReducer BEATS useState — and the answer is NOT "when state is complex".
 *
 * The real answer: when the next state depends on the CURRENT state in a non-trivial way, and
 * when several pieces of state must change TOGETHER, consistently. With `useState` you would
 * carry `lines`, `discount`, `total`, `itemCount` separately, and nothing stops them from
 * contradicting each other — `itemCount: 3` with an empty `lines` array is representable, and
 * some code path will eventually produce it.
 *
 * A reducer gives you:
 *   - ONE atomic transition per action. Impossible states become unrepresentable.
 *   - The update logic lives OUTSIDE the component, so it is testable as a pure function with
 *     no React at all: `expect(cartReducer(state, {type:'add', …})).toEqual(…)`.
 *   - `dispatch` has a STABLE IDENTITY (React guarantees it), so passing it to a memoized child
 *     or a context never breaks the memo — unlike a handful of hand-rolled callbacks.
 *   - The action log is a description of what the user DID, which is what makes undo/redo,
 *     time-travel debugging and analytics possible. That is Redux's whole thesis, in one hook.
 */
function cartReducer(state: CartState, action: CartAction): CartState {
  switch (action.type) {
    case 'add': {
      const existing = state.lines.find((line) => line.id === action.product.id);
      if (existing) {
        return {
          ...state,
          lines: state.lines.map((line) =>
            line.id === action.product.id ? { ...line, quantity: line.quantity + 1 } : line,
          ),
        };
      }
      return {
        ...state,
        lines: [
          ...state.lines,
          {
            id: action.product.id,
            title: action.product.title,
            price: action.product.price,
            quantity: 1,
          },
        ],
      };
    }
    case 'remove':
      return { ...state, lines: state.lines.filter((line) => line.id !== action.id) };
    case 'setQuantity':
      return {
        ...state,
        lines: state.lines.flatMap((line) =>
          line.id !== action.id
            ? [line]
            : action.quantity <= 0
              ? [] // Quantity 0 removes the line — one action, one consistent transition.
              : [{ ...line, quantity: action.quantity }],
        ),
      };
    case 'applyDiscount':
      return { ...state, discount: action.percent };
    case 'clear':
      return { lines: [], discount: 0 };
    default: {
      // Exhaustiveness check. Add an action type without a case and this stops compiling.
      const exhaustive: never = action;
      return exhaustive;
    }
  }
}

function ReducerDemo() {
  const [state, dispatch] = useReducer(cartReducer, { lines: [], discount: 0 });

  // DERIVED during render — not stored in state. Storing a total that must be kept in sync with
  // `lines` is exactly how the two drift apart.
  const subtotal = state.lines.reduce((sum, line) => sum + line.price * line.quantity, 0);
  const total = subtotal * (1 - state.discount / 100);

  return (
    <DemoPanel
      title="useReducer — one atomic transition per action"
      footer="cartReducer is a pure function: no React, fully unit-testable. `dispatch` has a stable identity, so memoized children never break."
    >
      <div className="mb-3 flex flex-wrap gap-1.5">
        {SMALL_CATALOGUE.slice(0, 3).map((product) => (
          <Button
            key={product.id}
            size="sm"
            variant="outline"
            onClick={() => dispatch({ type: 'add', product })}
          >
            + {product.title.split(' ').slice(0, 2).join(' ')}
          </Button>
        ))}
        <Button
          size="sm"
          variant="ghost"
          onClick={() => dispatch({ type: 'applyDiscount', percent: 10 })}
        >
          10% off
        </Button>
        <Button size="sm" variant="ghost" onClick={() => dispatch({ type: 'clear' })}>
          Clear
        </Button>
      </div>

      {state.lines.length === 0 ? (
        <p className="py-4 text-center text-sm text-slate-500">Basket is empty.</p>
      ) : (
        <ul className="space-y-1">
          {state.lines.map((line) => (
            <li
              key={line.id}
              className="flex items-center justify-between gap-2 rounded-lg bg-slate-50 px-2 py-1 text-xs dark:bg-slate-950/50"
            >
              <span className="truncate text-slate-800 dark:text-slate-200">{line.title}</span>
              <span className="flex shrink-0 items-center gap-1">
                <button
                  type="button"
                  aria-label={`Decrease ${line.title}`}
                  onClick={() =>
                    dispatch({ type: 'setQuantity', id: line.id, quantity: line.quantity - 1 })
                  }
                  className="size-6 rounded border border-slate-300 dark:border-slate-700"
                >
                  −
                </button>
                <span className="w-6 text-center tabular-nums">{line.quantity}</span>
                <button
                  type="button"
                  aria-label={`Increase ${line.title}`}
                  onClick={() =>
                    dispatch({ type: 'setQuantity', id: line.id, quantity: line.quantity + 1 })
                  }
                  className="size-6 rounded border border-slate-300 dark:border-slate-700"
                >
                  +
                </button>
              </span>
            </li>
          ))}
        </ul>
      )}

      <dl className="mt-3 space-y-0.5 border-t border-slate-200 pt-2 text-xs dark:border-slate-800">
        <div className="flex justify-between">
          <dt className="text-slate-500">Subtotal (derived, not stored)</dt>
          <dd className="tabular-nums">{formatPrice(subtotal)}</dd>
        </div>
        <div className="flex justify-between font-semibold">
          <dt>Total {state.discount ? `(−${state.discount}%)` : ''}</dt>
          <dd className="tabular-nums">{formatPrice(total)}</dd>
        </div>
      </dl>
    </DemoPanel>
  );
}

/* ================================================================== */
/* useRef — the two completely different jobs                          */
/* ================================================================== */

/**
 * `useRef` does TWO unrelated things, and conflating them is why people find it confusing:
 *
 *  1. A HANDLE ON A DOM NODE.  `<input ref={inputRef} />` → `inputRef.current.focus()`.
 *     The escape hatch to imperative DOM APIs React does not model: focus, scroll, media
 *     playback, measuring, canvas.
 *
 *  2. AN INSTANCE VARIABLE — mutable storage that survives renders and does NOT cause one.
 *     This is the class-component `this.something` that hooks otherwise took away from you.
 *     Timer ids, "have I already done this?" flags, the previous value of a prop, a render
 *     counter, the latest-callback pattern.
 *
 * The rule that unites them: A REF IS NOT REACTIVE. Changing `ref.current` renders nothing.
 * If the UI must update when the value changes, it is state, not a ref. If the UI must NOT
 * update — or if reading it during render would be a bug — it is a ref.
 */
function RefDemo() {
  // Job 1: a DOM handle.
  const inputRef = useRef<HTMLInputElement>(null);

  // Job 2: instance variables. Neither of these triggers a render when it changes.
  const focusCount = useRef(0);
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const [seconds, setSeconds] = useState(0);
  const [running, setRunning] = useState(false);

  useEffect(() => {
    if (!running) return;
    intervalRef.current = setInterval(() => setSeconds((s) => s + 1), 1000);
    return () => {
      if (intervalRef.current) clearInterval(intervalRef.current);
    };
  }, [running]);

  return (
    <DemoPanel
      title="useRef — a DOM handle AND an instance variable"
      footer="Changing ref.current never re-renders. That is the point of it, and the reason it is not state."
    >
      <div className="space-y-3">
        <div>
          <p className="mb-1 text-xs font-medium text-slate-500">1. DOM handle</p>
          <div className="flex gap-2">
            <input
              ref={inputRef}
              aria-label="Coupon code"
              placeholder="coupon code"
              className="flex-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-sm dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
            />
            <Button
              size="sm"
              variant="outline"
              onClick={() => {
                inputRef.current?.focus();
                // Mutating a ref: no render is scheduled. The number below only appears to
                // update because the timer's setState happens to re-render this component.
                focusCount.current += 1;
              }}
            >
              Focus it
            </Button>
          </div>
          <p className="mt-1 text-[0.6875rem] text-slate-500">
            focus() called {focusCount.current}× — a ref, so pressing the button does NOT re-render
            this component. The number only refreshes when something else does.
          </p>
        </div>

        <div>
          <p className="mb-1 text-xs font-medium text-slate-500">
            2. Instance variable (holding a timer id)
          </p>
          <MetricGrid>
            <Metric label="Seconds" value={seconds} />
            <Metric label="Timer id" value={running ? 'held in a ref' : '—'} />
          </MetricGrid>
          <Button
            size="sm"
            variant="outline"
            className="mt-2"
            onClick={() => setRunning((r) => !r)}
          >
            {running ? 'Stop' : 'Start'} the “reserved for 10:00” timer
          </Button>
        </div>
      </div>
    </DemoPanel>
  );
}

/* ================================================================== */

export function ContextReducerRefShowcase() {
  return (
    <div className="space-y-8">
      <DemoSection title="useContext">
        <SplitView>
          <ContextDemo />
          <RefDemo />
        </SplitView>
      </DemoSection>

      <DemoSection title="useReducer">
        <ReducerDemo />
      </DemoSection>

      <Takeaway title="useState or useReducer?">
        <p>
          Not “when state is complex”. Use a reducer when several pieces of state must change{' '}
          <strong>together, consistently</strong>, and the next state depends on the current one.
          The payoff is that <em>impossible states become unrepresentable</em>, the transition
          logic becomes a pure function you can unit-test without React, and{' '}
          <code>dispatch</code> has a stable identity so it never breaks a memoized child.
        </p>
        <p>
          The tell that you should have used a reducer:{' '}
          <code>setIsLoading(false); setError(null); setData(d);</code> — three setters that must
          never disagree, in a codebase where one day they will.
        </p>
      </Takeaway>
    </div>
  );
}

export default ContextReducerRefShowcase;
