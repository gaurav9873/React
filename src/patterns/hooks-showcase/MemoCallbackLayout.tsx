import { memo, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Button } from '@/components/ui';
import { useRenderCount } from '@/hooks';
import { DemoPanel, DemoSection, Metric, MetricGrid, SplitView, Takeaway } from '../_shared/DemoShell';
import { LARGE_CATALOGUE, SMALL_CATALOGUE, formatPrice } from '../_shared/demoData';

/* ================================================================== */
/* useMemo + useCallback (short form — the full proof is in the        */
/* Performance Lab; this is the "what is the API" version)             */
/* ================================================================== */

const MemoChild = memo(function MemoChild({ onPick }: { onPick: () => void }) {
  const renders = useRenderCount();
  return (
    <li className="flex items-center justify-between rounded-lg bg-slate-50 px-3 py-1.5 text-xs dark:bg-slate-950/50">
      <button type="button" onClick={onPick} className="underline underline-offset-2">
        memoized child
      </button>
      <span className="font-mono tabular-nums text-slate-500">×{renders}</span>
    </li>
  );
});

function MemoCallbackDemo() {
  const [tick, setTick] = useState(0);
  const [picked, setPicked] = useState(0);

  // useMemo: caches a VALUE. Here the value is expensive AND its identity matters (it feeds the
  // list below, and would feed any memoized child).
  const topRated = useMemo(
    () => [...LARGE_CATALOGUE].sort((a, b) => b.rating - a.rating).slice(0, 3),
    [],
  );

  // useCallback: caches a FUNCTION's identity. `useCallback(fn, deps)` is exactly
  // `useMemo(() => fn, deps)` — same hook, sugar for the function case.
  const stablePick = useCallback(() => setPicked((p) => p + 1), []);

  return (
    <DemoPanel
      title="useMemo (cache a value) + useCallback (cache a function's identity)"
      footer="useCallback(fn, deps) IS useMemo(() => fn, deps). One caches the result; the other caches the function itself."
    >
      <ul className="space-y-1">
        {topRated.map((product) => (
          <li
            key={product.id}
            className="flex items-center justify-between rounded-lg bg-slate-50 px-3 py-1.5 text-xs dark:bg-slate-950/50"
          >
            <span className="truncate text-slate-800 dark:text-slate-200">{product.title}</span>
            <span className="tabular-nums text-slate-500">
              ★{product.rating.toFixed(1)} · {formatPrice(product.price)}
            </span>
          </li>
        ))}
        <MemoChild onPick={stablePick} />
      </ul>

      <MetricGrid>
        <Metric label="Parent renders" value={tick} />
        <Metric label="Picked" value={picked} />
      </MetricGrid>

      <Button size="sm" variant="outline" className="mt-2" onClick={() => setTick((t) => t + 1)}>
        Re-render the parent
      </Button>
      <p className="mt-2 text-xs text-slate-500">
        The memoized child&apos;s counter does not move: its only prop is a{' '}
        <code className="font-mono">useCallback</code>-stable function. Swap that for an inline
        arrow and it climbs with the parent — that experiment is the{' '}
        <strong>Performance Lab → memo</strong> demo.
      </p>
    </DemoPanel>
  );
}

/* ================================================================== */
/* useLayoutEffect — the visible flash                                 */
/* ================================================================== */

/**
 * useEffect vs useLayoutEffect — the ONLY difference that matters is WHEN they run:
 *
 *   render → React mutates the DOM → useLayoutEffect (SYNCHRONOUS) → browser PAINTS → useEffect
 *
 * `useLayoutEffect` runs after the DOM is updated but BEFORE the browser paints. So if you
 * measure the DOM and then setState, React re-renders and re-commits before a single pixel has
 * been shown — the user never sees the intermediate state.
 *
 * `useEffect` runs AFTER paint. If you measure and setState there, the user sees ONE FRAME of the
 * un-repositioned element. That is the FLASH, and the tooltip below demonstrates it: it is
 * rendered at its default position, painted, and only then moved.
 *
 * COST: layout effects BLOCK PAINT. Slow work in one directly delays the frame, so this is not a
 * "safer useEffect" — it is a sharper tool. Use it only when the user would otherwise see a wrong
 * intermediate state: measuring for positioning (tooltips, popovers), reading scroll position
 * before a DOM mutation, or synchronously applying a scroll restoration.
 *
 * (And on the server it cannot run at all — see `useIsomorphicLayoutEffect` in @/hooks.)
 */
function Tooltip({ useLayout, text }: { useLayout: boolean; text: string }) {
  const tipRef = useRef<HTMLDivElement>(null);
  // Deliberately WRONG initial position, so that "measure then correct" is visible.
  const [offset, setOffset] = useState(0);

  const measure = () => {
    const node = tipRef.current;
    if (!node) return;
    // Centre the tooltip over its anchor: we cannot know the width until it is in the DOM, so
    // this genuinely has to happen after render. That is the tooltip-positioning problem, and
    // it is the canonical useLayoutEffect case.
    setOffset(-node.offsetWidth / 2);
  };

  // Both hooks are always called — swapping which one *does the work* keeps the hook order
  // stable. Calling a hook conditionally is the rule you cannot break.
  useLayoutEffect(() => {
    if (useLayout) measure();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [useLayout, text]);

  useEffect(() => {
    if (!useLayout) measure();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [useLayout, text]);

  return (
    <div className="relative inline-block">
      <span className="rounded-lg bg-slate-200 px-3 py-1.5 text-xs dark:bg-slate-800">
        ⓘ stock info
      </span>
      <div
        ref={tipRef}
        role="tooltip"
        style={{ left: '50%', marginLeft: offset }}
        className="absolute top-full mt-1 whitespace-nowrap rounded-md bg-slate-900 px-2 py-1 text-[0.6875rem] text-white dark:bg-slate-100 dark:text-slate-900"
      >
        {text}
      </div>
    </div>
  );
}

function LayoutEffectDemo() {
  const [text, setText] = useState('Only 3 left in stock');
  const [nonce, setNonce] = useState(0);

  const remount = () => {
    // Changing the text changes the tooltip's WIDTH, which forces a re-measure — that is the
    // frame in which the flash happens.
    setText((t) =>
      t.length > 25
        ? 'Only 3 left'
        : 'Only 3 left — order within 2 hours for next-day delivery',
    );
    setNonce((n) => n + 1);
  };

  return (
    <DemoPanel
      title="useLayoutEffect — measure BEFORE paint (the flash demo)"
      footer="Press the button repeatedly and watch the two tooltips. The useEffect one visibly jumps into place; the useLayoutEffect one is simply correct."
    >
      <div className="grid gap-8 pb-16 pt-2 sm:grid-cols-2">
        <div className="text-center">
          <p className="mb-6 text-xs font-medium text-red-600 dark:text-red-400">
            useEffect — measures AFTER paint
          </p>
          {/* key={nonce}: force a remount so the "wrong then corrected" sequence replays. */}
          <Tooltip key={`e-${nonce}`} useLayout={false} text={text} />
        </div>

        <div className="text-center">
          <p className="mb-6 text-xs font-medium text-emerald-600 dark:text-emerald-400">
            useLayoutEffect — measures BEFORE paint
          </p>
          <Tooltip key={`l-${nonce}`} useLayout text={text} />
        </div>
      </div>

      <Button size="sm" variant="outline" onClick={remount}>
        Change the text (forces a re-measure)
      </Button>
    </DemoPanel>
  );
}

/* ================================================================== */

export function MemoCallbackLayoutShowcase() {
  return (
    <div className="space-y-8">
      <DemoSection title="useMemo · useCallback · useLayoutEffect">
        <SplitView>
          <MemoCallbackDemo />
          <DemoPanel
            title="Reference"
            footer={`Catalogue: ${SMALL_CATALOGUE.length} demo products, ${LARGE_CATALOGUE.length.toLocaleString('en-GB')} in the big one.`}
          >
            <dl className="space-y-2 text-xs">
              <div>
                <dt className="font-semibold text-slate-900 dark:text-slate-100">useMemo</dt>
                <dd className="text-slate-600 dark:text-slate-400">
                  Caches a <em>value</em>. Use when the computation is genuinely expensive, or when
                  the result&apos;s <em>identity</em> feeds a memoized child / context / dep array.
                </dd>
              </div>
              <div>
                <dt className="font-semibold text-slate-900 dark:text-slate-100">useCallback</dt>
                <dd className="text-slate-600 dark:text-slate-400">
                  Caches a <em>function&apos;s identity</em>. Literally{' '}
                  <code className="font-mono">useMemo(() =&gt; fn, deps)</code>. Pointless unless
                  something downstream is comparing that identity.
                </dd>
              </div>
              <div>
                <dt className="font-semibold text-slate-900 dark:text-slate-100">
                  useLayoutEffect
                </dt>
                <dd className="text-slate-600 dark:text-slate-400">
                  Runs after DOM mutation, <em>before</em> paint. Blocks the frame. Only for
                  measure-then-reposition, where the user would otherwise see a wrong frame.
                </dd>
              </div>
            </dl>
          </DemoPanel>
        </SplitView>

        <LayoutEffectDemo />
      </DemoSection>

      <Takeaway variant="warning" title="useLayoutEffect is not a safer useEffect">
        <p>
          It <strong>blocks the paint</strong>. Every millisecond spent in a layout effect is a
          millisecond the user is looking at the previous frame. Putting a fetch, or any non-trivial
          work, in one directly costs you frame time.
        </p>
        <p>
          Reach for it when — and only when — the user would otherwise see a{' '}
          <em>visibly wrong intermediate frame</em>: positioning a tooltip/popover you have to
          measure first, reading scroll position before a mutation, restoring scroll on navigation.
          Everything else is <code>useEffect</code>.
        </p>
      </Takeaway>
    </div>
  );
}

export default MemoCallbackLayoutShowcase;
