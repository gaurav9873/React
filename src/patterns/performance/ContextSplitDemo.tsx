import {
  createContext,
  memo,
  useCallback,
  useContext,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import { Button } from '@/components/ui';
import { useRenderCount } from '@/hooks';
import { DemoPanel, DemoSection, Metric, MetricGrid, SplitView, Takeaway } from '../_shared/DemoShell';

/**
 * ============================================================================
 *  CONTEXT RE-RENDERS EVERY CONSUMER. Two fixes, and one thing that never works.
 * ============================================================================
 *
 * The rule: when a Provider's `value` changes (compared with `Object.is`), EVERY component that
 * calls `useContext` on that context re-renders. Not the ones that read the changed field —
 * ALL of them. Context has no selectors; it is a broadcast, not a store.
 *
 * ⚠️  THE THING THAT NEVER WORKS: `React.memo` on the consumer.
 *     `memo` compares PROPS. A context read is not a prop. A memoized component that calls
 *     `useContext` re-renders on every context change regardless of its props, and people lose
 *     hours to this. The bail-out you are looking for is not available at the consumer; the fix
 *     has to happen at the PROVIDER.
 *
 * TWO REAL FIXES, and they are complementary — do both:
 *
 *   FIX 1 — MEMOIZE THE VALUE.
 *     `<Ctx.Provider value={{ cart, addItem }}>` creates a NEW OBJECT on every render of the
 *     provider. New object ⇒ Object.is says "changed" ⇒ every consumer re-renders, even when
 *     `cart` and `addItem` are identical to last time. `useMemo` the value. This is the single
 *     most common context performance bug, and it is a one-line fix.
 *
 *   FIX 2 — SPLIT THE CONTEXT: state in one, dispatch/actions in the other.
 *     Even with a memoized value, a component that only ever *dispatches* (the "Add to cart"
 *     button) re-renders every time the cart CONTENTS change — because it reads the one context
 *     that carries both. Yet its output does not depend on the cart at all.
 *
 *     Splitting them means the dispatch context's value is stable FOREVER (setState/dispatch are
 *     guaranteed-stable identities from React), so dispatch-only consumers NEVER re-render from a
 *     state change. This is exactly the shape Redux, Zustand and Jotai give you by default —
 *     which is the honest headline below.
 */

/* ------------------------------------------------------------------ */
/* ❌ The naive context: one context, unmemoized value                  */
/* ------------------------------------------------------------------ */

interface NaiveValue {
  count: number;
  theme: string;
  add: () => void;
}

const NaiveContext = createContext<NaiveValue>({ count: 0, theme: 'light', add: () => {} });

function NaiveProvider({ children }: { children: ReactNode }) {
  const [count, setCount] = useState(0);
  const [theme, setTheme] = useState('light');

  // ☠️  A fresh object literal on EVERY render. Every consumer re-renders, always.
  const value: NaiveValue = { count, theme, add: () => setCount((c) => c + 1) };

  return (
    <NaiveContext.Provider value={value}>
      <div className="mb-3 flex gap-2">
        <Button size="sm" onClick={() => setCount((c) => c + 1)}>
          Add to cart
        </Button>
        <Button
          size="sm"
          variant="outline"
          onClick={() => setTheme((t) => (t === 'light' ? 'dark' : 'light'))}
        >
          Toggle theme (unrelated!)
        </Button>
      </div>
      {children}
    </NaiveContext.Provider>
  );
}

/** Reads only `count`. */
const NaiveCartBadge = memo(function NaiveCartBadge() {
  const { count } = useContext(NaiveContext);
  const renders = useRenderCount();
  return <Consumer label="CartBadge (reads count)" value={count} renders={renders} tone="bad" />;
});

/** Reads only `theme` — and re-renders when the CART changes. */
const NaiveThemeLabel = memo(function NaiveThemeLabel() {
  const { theme } = useContext(NaiveContext);
  const renders = useRenderCount();
  return <Consumer label="ThemeLabel (reads theme)" value={theme} renders={renders} tone="bad" />;
});

/** Reads NOTHING but the action — and still re-renders on every cart AND theme change. */
const NaiveAddButton = memo(function NaiveAddButton() {
  const { add } = useContext(NaiveContext);
  const renders = useRenderCount();
  return (
    <Consumer
      label="AddButton (reads only the action)"
      value={<button type="button" onClick={add} className="underline">add()</button>}
      renders={renders}
      tone="bad"
    />
  );
});

/* ------------------------------------------------------------------ */
/* ✅ Fixed: split contexts + memoized values                          */
/* ------------------------------------------------------------------ */

interface CartState {
  count: number;
}

const CartStateContext = createContext<CartState>({ count: 0 });
const ThemeStateContext = createContext<string>('light');

/**
 * The actions context. Its value is memoized with an EMPTY dep array, so its identity is stable
 * for the entire lifetime of the provider. A consumer of this context can therefore never be
 * re-rendered by a state change — there is no state in it.
 *
 * `setCount` from useState (and `dispatch` from useReducer) are guaranteed by React to be stable
 * across renders, which is what makes the empty dep array correct rather than a lie.
 */
interface CartActions {
  add: () => void;
}
const CartActionsContext = createContext<CartActions>({ add: () => {} });

function SplitProvider({ children }: { children: ReactNode }) {
  const [count, setCount] = useState(0);
  const [theme, setTheme] = useState('light');

  const cartState = useMemo<CartState>(() => ({ count }), [count]);

  // Stable forever. `setCount` never changes identity, so `add` never does either.
  const cartActions = useMemo<CartActions>(
    () => ({ add: () => setCount((c) => c + 1) }),
    [],
  );

  const toggleTheme = useCallback(
    () => setTheme((t: string) => (t === 'light' ? 'dark' : 'light')),
    [],
  );

  return (
    <CartActionsContext.Provider value={cartActions}>
      <CartStateContext.Provider value={cartState}>
        {/* A primitive string needs no memo — it compares by value. */}
        <ThemeStateContext.Provider value={theme}>
          <div className="mb-3 flex gap-2">
            <Button size="sm" onClick={cartActions.add}>
              Add to cart
            </Button>
            <Button size="sm" variant="outline" onClick={toggleTheme}>
              Toggle theme (unrelated!)
            </Button>
          </div>
          {children}
        </ThemeStateContext.Provider>
      </CartStateContext.Provider>
    </CartActionsContext.Provider>
  );
}

const SplitCartBadge = memo(function SplitCartBadge() {
  const { count } = useContext(CartStateContext);
  const renders = useRenderCount();
  return (
    <Consumer label="CartBadge (reads cart state)" value={count} renders={renders} tone="neutral" />
  );
});

const SplitThemeLabel = memo(function SplitThemeLabel() {
  const theme = useContext(ThemeStateContext);
  const renders = useRenderCount();
  return (
    <Consumer
      label="ThemeLabel (reads theme state)"
      value={theme}
      renders={renders}
      tone="neutral"
    />
  );
});

const SplitAddButton = memo(function SplitAddButton() {
  // Reads the ACTIONS context only. Its value never changes, so this component renders ONCE and
  // then never again, no matter how many items go into the cart.
  const { add } = useContext(CartActionsContext);
  const renders = useRenderCount();
  return (
    <Consumer
      label="AddButton (reads only the actions context)"
      value={<button type="button" onClick={add} className="underline">add()</button>}
      renders={renders}
      tone="good"
    />
  );
});

/* ------------------------------------------------------------------ */

function Consumer({
  label,
  value,
  renders,
  tone,
}: {
  label: string;
  value: ReactNode;
  renders: number;
  tone: 'neutral' | 'good' | 'bad';
}) {
  const toneClass =
    tone === 'good'
      ? 'text-emerald-600 dark:text-emerald-400'
      : tone === 'bad'
        ? 'text-red-600 dark:text-red-400'
        : 'text-slate-600 dark:text-slate-400';

  return (
    <li className="flex items-center justify-between gap-3 rounded-lg bg-slate-50 px-3 py-1.5 text-xs dark:bg-slate-950/50">
      <span className="text-slate-700 dark:text-slate-300">{label}</span>
      <span className="flex items-center gap-3">
        <span className="font-mono text-slate-500">{value}</span>
        <span className={`font-mono tabular-nums ${toneClass}`}>×{renders}</span>
      </span>
    </li>
  );
}

export function ContextSplitDemo() {
  return (
    <div className="space-y-6">
      <Takeaway title="A context value change re-renders EVERY consumer — memo on the consumer will not save you">
        <p>
          Press <strong>Toggle theme</strong> in the left panel. The <code>CartBadge</code> —
          which does not read the theme, and <em>is</em> wrapped in <code>React.memo</code> — still
          re-renders. <code>memo</code> compares props, and a context read is not a prop.
        </p>
        <p>The right panel does the same thing with the two fixes applied.</p>
      </Takeaway>

      <DemoSection title="Same three consumers, two providers">
        <SplitView>
          <DemoPanel
            tone="bad"
            title="❌ One context, value = {…} recreated every render"
            footer="Every button press re-renders all three consumers. The AddButton does not even read state, and it still re-renders."
          >
            <NaiveProvider>
              <ul className="space-y-1">
                <NaiveCartBadge />
                <NaiveThemeLabel />
                <NaiveAddButton />
              </ul>
            </NaiveProvider>
          </DemoPanel>

          <DemoPanel
            tone="good"
            title="✅ Split contexts + memoized values"
            footer="Toggle the theme: only the ThemeLabel moves. Add to cart: only the CartBadge moves. The AddButton renders once and never again."
          >
            <SplitProvider>
              <ul className="space-y-1">
                <SplitCartBadge />
                <SplitThemeLabel />
                <SplitAddButton />
              </ul>
            </SplitProvider>
          </DemoPanel>
        </SplitView>
      </DemoSection>

      <MetricGrid>
        <Metric label="Fix 1" value="useMemo the value" hint="stops the new-object-every-render churn" />
        <Metric label="Fix 2" value="Split state / actions" hint="actions value is stable forever" />
        <Metric label="Does React.memo help?" value="No" tone="bad" hint="context reads are not props" />
        <Metric label="Better answer" value="A store" hint="Redux / Zustand: selector subscriptions" />
      </MetricGrid>

      <Takeaway variant="warning" title="The honest conclusion: context is not a state manager">
        <p>
          Both fixes are real and you should apply both — but notice what you cannot do:{' '}
          <strong>subscribe to part of a context</strong>. A consumer that needs{' '}
          <code>cart.items[3].quantity</code> re-renders when <em>anything</em> in the cart changes.
          Splitting helps only at the granularity you split at, and you cannot split forever.
        </p>
        <p>
          That is precisely the gap Redux (<code>useSelector</code>), Zustand and Jotai fill:
          selector-level subscriptions, so a component re-renders only when the slice it{' '}
          <em>selected</em> changes. Under the hood they are built on{' '}
          <code>useSyncExternalStore</code> — see the hooks showcase.
        </p>
        <p>
          Context is a <strong>dependency-injection</strong> mechanism: excellent for values that
          rarely change (theme, locale, the current user, a query client). Reach for a store when
          the value changes often and consumers care about different parts of it.
        </p>
      </Takeaway>
    </div>
  );
}

export default ContextSplitDemo;
