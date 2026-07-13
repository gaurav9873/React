import { memo, useCallback, useState } from 'react';
import { Button } from '@/components/ui';
import { useRenderCount } from '@/hooks';
import { DemoPanel, DemoSection, Metric, MetricGrid, SplitView, Takeaway } from '../_shared/DemoShell';
import { SMALL_CATALOGUE, formatPrice, type DemoProduct } from '../_shared/demoData';

/**
 * ============================================================================
 *  React.memo + useCallback — THE demo. If you can explain this one, you can
 *  answer the memoization question in any interview.
 * ============================================================================
 *
 * `React.memo(Component)` says: "before re-rendering me, shallow-compare my new props to my old
 * ones with Object.is. If they are all the same, skip the render."
 *
 * The trap: for an OBJECT, an ARRAY, or a FUNCTION, `Object.is` compares IDENTITY, not content.
 * An inline arrow — `onAddToCart={() => add(p.id)}` — is a brand-new function object on every
 * render of the parent. So `Object.is(oldFn, newFn)` is false, so the props "changed", so
 * `React.memo` re-renders anyway.
 *
 *   → THE MEMO DID NOTHING. Worse than nothing: you now pay for the comparison too.
 *
 * `useCallback(fn, deps)` fixes it by returning the SAME function object across renders (until a
 * dep changes). `React.memo` + `useCallback` are a MATCHED PAIR — one without the other is
 * usually pointless:
 *
 *   - memo without stable props  → memo never bails out. Pure overhead.
 *   - useCallback without memo   → you stabilised an identity nobody was comparing. Pure overhead.
 *
 * Toggle both switches below and read the render counts. That is the whole lesson.
 */

interface RowProps {
  product: DemoProduct;
  onAddToCart: (id: number) => void;
}

/* The unmemoized row: re-renders whenever its parent does, full stop. */
function PlainRow({ product, onAddToCart }: RowProps) {
  const renders = useRenderCount();

  return (
    <li className="flex items-center justify-between gap-2 rounded-lg bg-slate-50 px-3 py-1.5 text-xs dark:bg-slate-950/50">
      <span className="truncate text-slate-800 dark:text-slate-200">{product.title}</span>
      <span className="flex shrink-0 items-center gap-2">
        <span className="tabular-nums text-slate-500">{formatPrice(product.price)}</span>
        <span
          className="rounded bg-red-100 px-1.5 py-0.5 font-mono tabular-nums text-red-700 dark:bg-red-950 dark:text-red-300"
          title="renders"
        >
          ×{renders}
        </span>
        <Button size="sm" variant="ghost" onClick={() => onAddToCart(product.id)}>
          Add
        </Button>
      </span>
    </li>
  );
}

/**
 * The memoized row. Same component, wrapped.
 *
 * `memo` at MODULE SCOPE, never inside render — calling `memo()` during a render produces a new
 * component type every time, which unmounts and remounts the subtree. Same rule as HOCs.
 */
const MemoRow = memo(function MemoRow({ product, onAddToCart }: RowProps) {
  const renders = useRenderCount();

  return (
    <li className="flex items-center justify-between gap-2 rounded-lg bg-slate-50 px-3 py-1.5 text-xs dark:bg-slate-950/50">
      <span className="truncate text-slate-800 dark:text-slate-200">{product.title}</span>
      <span className="flex shrink-0 items-center gap-2">
        <span className="tabular-nums text-slate-500">{formatPrice(product.price)}</span>
        <span
          className="rounded bg-emerald-100 px-1.5 py-0.5 font-mono tabular-nums text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300"
          title="renders"
        >
          ×{renders}
        </span>
        <Button size="sm" variant="ghost" onClick={() => onAddToCart(product.id)}>
          Add
        </Button>
      </span>
    </li>
  );
});

const ROWS = SMALL_CATALOGUE.slice(0, 4);

export function MemoDemo() {
  // The unrelated state whose changes should NOT reach the rows.
  const [cartCount, setCartCount] = useState(0);
  const [stableHandler, setStableHandler] = useState(false);

  const parentRenders = useRenderCount();

  // ── STABLE: same function object across renders (deps are empty, and the functional
  //    setState form means we never need `cartCount` in the closure — that is what keeps the
  //    dep array empty and therefore the identity truly stable).
  const stableAdd = useCallback((_id: number) => {
    setCartCount((count) => count + 1);
  }, []);

  // ── UNSTABLE: a brand-new function object on EVERY render of this component.
  const unstableAdd = (_id: number) => {
    setCartCount((count) => count + 1);
  };

  const handler = stableHandler ? stableAdd : unstableAdd;

  return (
    <div className="space-y-6">
      <Takeaway title="React.memo and useCallback are a matched pair">
        <p>
          Press <strong>Add to cart</strong> (which changes state the rows do not care about) and
          watch the counters. Then flip the handler switch and press it again.
        </p>
        <p>
          With an <strong>inline arrow</strong>, the memoized column climbs exactly as fast as the
          plain one — <code>React.memo</code> is doing nothing but adding a comparison. With{' '}
          <code>useCallback</code>, it freezes.
        </p>
      </Takeaway>

      <div className="flex flex-wrap items-center gap-3">
        <Button size="sm" onClick={() => setCartCount((c) => c + 1)}>
          Add to cart (re-renders the parent) — {cartCount}
        </Button>

        <label className="flex cursor-pointer items-center gap-2 text-sm text-slate-700 dark:text-slate-300">
          <input
            type="checkbox"
            checked={stableHandler}
            onChange={(event) => setStableHandler(event.target.checked)}
            className="size-4 rounded border-slate-300 dark:border-slate-700"
          />
          Pass a <code className="font-mono text-xs">useCallback</code>-stable handler
          <span className="text-xs text-slate-500">
            (unchecked = inline arrow, a new identity every render)
          </span>
        </label>
      </div>

      <MetricGrid>
        <Metric label="Parent renders" value={parentRenders} />
        <Metric
          label="Handler identity"
          value={stableHandler ? 'stable' : 'NEW each render'}
          tone={stableHandler ? 'good' : 'bad'}
        />
        <Metric
          label="memo bails out?"
          value={stableHandler ? 'YES' : 'NO'}
          tone={stableHandler ? 'good' : 'bad'}
          hint={stableHandler ? 'props are Object.is-equal' : 'onAddToCart differs every time'}
        />
        <Metric label="Cart" value={cartCount} />
      </MetricGrid>

      <DemoSection title="Same list, same props, one wrapped in React.memo">
        <SplitView>
          <DemoPanel
            tone="bad"
            title="Plain — no React.memo"
            footer="Re-renders whenever the parent does. Always. There is no bail-out to reach."
          >
            <ul className="space-y-1">
              {ROWS.map((product) => (
                <PlainRow key={product.id} product={product} onAddToCart={handler} />
              ))}
            </ul>
          </DemoPanel>

          <DemoPanel
            tone={stableHandler ? 'good' : 'bad'}
            title="React.memo(Row)"
            footer={
              stableHandler
                ? 'Frozen. Props are Object.is-equal, so React skips the render entirely.'
                : '⚠️ Climbing in lockstep with the plain column — the inline arrow DEFEATS the memo. Tick the box above.'
            }
          >
            <ul className="space-y-1">
              {ROWS.map((product) => (
                <MemoRow key={product.id} product={product} onAddToCart={handler} />
              ))}
            </ul>
          </DemoPanel>
        </SplitView>
      </DemoSection>

      <Takeaway variant="warning" title="Read this before you memoize everything">
        <p>
          <strong>Memoization is not free.</strong> <code>React.memo</code> costs a shallow prop
          comparison on every render; <code>useCallback</code>/<code>useMemo</code> cost a dep-array
          comparison plus retained memory. For a component that renders a{' '}
          <code>&lt;li&gt;</code> with two spans, re-rendering is <em>cheaper</em> than checking
          whether it should. Wrapping everything in memo makes an app measurably slower.
        </p>
        <p>
          <strong>The prop that most often defeats memo is not a function.</strong> It is{' '}
          <code>style=&#123;&#123; margin: 8 &#125;&#125;</code>, or{' '}
          <code>items=&#123;items.filter(...)&#125;</code>, or <code>options=&#123;[...]&#125;</code>{' '}
          — an object/array literal recreated in the parent&apos;s render. Use{' '}
          <code>useWhyDidYouUpdate</code> from <code>@/hooks</code> to find out which one it is
          instead of guessing.
        </p>
        <p>
          <strong>Structure beats memoization.</strong> Before reaching for memo, ask whether the
          state can move <em>down</em> (so the expensive subtree is not under it), or whether the
          expensive subtree can be passed as <code>children</code> (children created by a parent
          that does not re-render are already stable — no memo needed). Those fixes are free and
          they do not rot.
        </p>
        <p className="text-xs opacity-80">
          Note: in development, StrictMode renders every component twice, so these counters climb
          in 2s. The <em>contrast</em> between the columns is what matters, and it is exact.
        </p>
      </Takeaway>
    </div>
  );
}

export default MemoDemo;
