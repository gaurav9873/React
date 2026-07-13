import { useLayoutEffect, useRef, useState } from 'react';
import { useRenderCount, useThrottledCallback } from '@/hooks';
import { DemoPanel, DemoSection, Metric, MetricGrid, SplitView, Takeaway } from '../_shared/DemoShell';
import { LARGE_CATALOGUE, formatPrice } from '../_shared/demoData';

/**
 * ============================================================================
 *  WINDOWING / VIRTUALIZATION — hand-rolled, no library
 * ============================================================================
 *
 * THE THING TO UNDERSTAND FIRST: memoization cannot fix this.
 *
 * `React.memo`, `useMemo`, `useCallback` all attack the same cost — the cost of React RE-RENDERING
 * a component that did not need to. They are worth nothing here, because the problem is not
 * re-rendering. The problem is the FIRST render, and it is not a React problem at all:
 *
 *   - 10,000 rows = 10,000 React elements to create, 10,000 fibers to reconcile, and
 *   - 10,000 DOM NODES the browser must lay out, style and paint.
 *
 * The DOM is the bottleneck. Every node has a box, computed style, and a place in the layout
 * tree; the browser's layout pass is roughly linear in node count, and 10k nodes is tens of
 * milliseconds of layout, every time anything reflows. Memory goes up. Scrolling gets janky
 * because compositing a huge layer tree is expensive. `React.memo` on a row that is *already
 * mounted and never re-rendering* saves you exactly nothing.
 *
 * THE ONLY FIX IS TO RENDER FEWER NODES. The user can see about 12 rows. Render 12 (plus a small
 * overscan buffer) and fake the rest with height:
 *
 *   1. A spacer div of `totalRows × rowHeight` gives the scrollbar the right size and the right
 *      scroll range. The browser thinks the list is 400,000px tall.
 *   2. On scroll, compute which slice of rows falls inside the viewport:
 *          startIndex = floor(scrollTop / rowHeight)
 *   3. Render ONLY that slice, absolutely positioned at `startIndex × rowHeight`.
 *
 * That is the entire algorithm. react-window / TanStack Virtual add variable row heights,
 * horizontal windowing, sticky items, dynamic measurement and a great deal of scroll-anchoring
 * subtlety — use them in production. But this is the idea, and being able to write it is the
 * point of the exercise.
 *
 * ACCESSIBILITY, since a virtualized list is a common a11y disaster:
 *   - The container carries `role="list"` and each row `role="listitem"`; `aria-setsize` and
 *     `aria-posinset` tell a screen reader "item 4,201 of 10,000" even though only 14 items are
 *     in the DOM. Without them, the user is told there are 14 products.
 *   - Ctrl+F / find-in-page CANNOT find text that is not in the DOM. That is a real, permanent
 *     cost of virtualization, and if your list must be searchable by the browser, you cannot
 *     virtualize it.
 */

const ROW_HEIGHT = 36;
const VIEWPORT_HEIGHT = 320;

/**
 * OVERSCAN: render a few rows above and below the viewport. Without it, a fast scroll shows a
 * flash of blank space, because the scroll event and the re-render land a frame or two after the
 * browser has already painted the new scroll position.
 */
const OVERSCAN = 3;

function Row({
  index,
  title,
  price,
  stock,
}: {
  index: number;
  title: string;
  price: number;
  stock: number;
}) {
  return (
    <div
      role="listitem"
      aria-setsize={LARGE_CATALOGUE.length}
      aria-posinset={index + 1}
      style={{ height: ROW_HEIGHT }}
      className="flex items-center justify-between gap-3 border-b border-slate-100 px-3 text-xs dark:border-slate-800"
    >
      <span className="w-12 shrink-0 font-mono tabular-nums text-slate-400">#{index + 1}</span>
      <span className="flex-1 truncate text-slate-800 dark:text-slate-200">{title}</span>
      <span className="tabular-nums text-slate-500">{formatPrice(price)}</span>
      <span className="w-16 shrink-0 text-right tabular-nums text-slate-400">{stock} left</span>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* The virtualized list                                                */
/* ------------------------------------------------------------------ */

function VirtualList({ onDomCount }: { onDomCount: (count: number) => void }) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [scrollTop, setScrollTop] = useState(0);
  const renders = useRenderCount();

  // THROTTLED, not debounced. A debounced scroll handler updates nothing until the user STOPS
  // scrolling — the list would stay blank mid-gesture. Throttle keeps it updating during the
  // scroll, which is exactly the distinction in the useDebounce/useThrottle comments.
  // (16ms ≈ one frame at 60fps.)
  const handleScroll = useThrottledCallback((next: number) => setScrollTop(next), 16);

  const total = LARGE_CATALOGUE.length;

  // ── The three lines that ARE virtualization ──────────────────────────────
  const firstVisible = Math.floor(scrollTop / ROW_HEIGHT);
  const startIndex = Math.max(0, firstVisible - OVERSCAN);
  const endIndex = Math.min(
    total,
    firstVisible + Math.ceil(VIEWPORT_HEIGHT / ROW_HEIGHT) + OVERSCAN,
  );
  // ────────────────────────────────────────────────────────────────────────

  const visible = LARGE_CATALOGUE.slice(startIndex, endIndex);

  // Count the DOM nodes that actually exist, so the claim is a measurement and not a boast.
  // A LAYOUT effect: it runs after the DOM is mutated but before paint, so we never report a
  // count from a frame that the user never saw.
  useLayoutEffect(() => {
    onDomCount(containerRef.current?.querySelectorAll('[role="listitem"]').length ?? 0);
  });

  return (
    <>
      <div
        ref={containerRef}
        role="list"
        aria-label="All products (virtualized)"
        tabIndex={0}
        onScroll={(event) => handleScroll(event.currentTarget.scrollTop)}
        style={{ height: VIEWPORT_HEIGHT }}
        className="relative overflow-auto rounded-lg border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900"
      >
        {/* The spacer. Gives the scrollbar the correct range for 10,000 rows that do not exist. */}
        <div style={{ height: total * ROW_HEIGHT }} aria-hidden="true">
          {/* The window: translated down to sit exactly where the visible slice belongs. */}
          <div
            style={{ transform: `translateY(${startIndex * ROW_HEIGHT}px)` }}
            className="absolute inset-x-0 top-0"
          >
            {visible.map((product, offset) => (
              <Row
                key={product.id}
                index={startIndex + offset}
                title={product.title}
                price={product.price}
                stock={product.stock}
              />
            ))}
          </div>
        </div>
      </div>

      <MetricGrid>
        <Metric label="Rows in data" value={total.toLocaleString('en-GB')} />
        <Metric
          label="Rows in the DOM"
          value={visible.length}
          tone="good"
          hint={`${(((total - visible.length) / total) * 100).toFixed(2)}% not rendered`}
        />
        <Metric label="Window" value={`${startIndex}–${endIndex}`} hint={`overscan ±${OVERSCAN}`} />
        <Metric label="List renders" value={renders} hint="one per throttled scroll frame" />
      </MetricGrid>
    </>
  );
}

/* ------------------------------------------------------------------ */
/* The naive list — opt-in, because it really does hurt                */
/* ------------------------------------------------------------------ */

function NaiveList({ onDomCount }: { onDomCount: (count: number) => void }) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [renderMs, setRenderMs] = useState(0);
  const startedAt = useRef(0);

  startedAt.current = performance.now();

  useLayoutEffect(() => {
    // Measured in a LAYOUT effect: it runs after React has committed all 10,000 nodes to the DOM
    // but before the browser paints, so it captures React's render+commit cost. (The browser's
    // own layout/paint of those 10,000 nodes happens AFTER this and is not even counted — the
    // real cost is worse than the number shown.)
    setRenderMs(performance.now() - startedAt.current);
    onDomCount(containerRef.current?.querySelectorAll('[role="listitem"]').length ?? 0);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <>
      <div
        ref={containerRef}
        role="list"
        aria-label="All products (naive)"
        style={{ height: VIEWPORT_HEIGHT }}
        className="overflow-auto rounded-lg border border-red-200 bg-white dark:border-red-900 dark:bg-slate-900"
      >
        {LARGE_CATALOGUE.map((product, index) => (
          <Row
            key={product.id}
            index={index}
            title={product.title}
            price={product.price}
            stock={product.stock}
          />
        ))}
      </div>

      <MetricGrid>
        <Metric label="Rows in data" value={LARGE_CATALOGUE.length.toLocaleString('en-GB')} />
        <Metric
          label="Rows in the DOM"
          value={LARGE_CATALOGUE.length.toLocaleString('en-GB')}
          tone="bad"
          hint="every single one"
        />
        <Metric
          label="React render + commit"
          value={`${renderMs.toFixed(0)} ms`}
          tone="bad"
          hint="before the browser has even laid it out"
        />
        <Metric label="Memoization helps?" value="No" tone="bad" hint="nothing to skip" />
      </MetricGrid>
    </>
  );
}

/* ------------------------------------------------------------------ */

export function VirtualizedList() {
  const [naiveMounted, setNaiveMounted] = useState(false);
  const [virtualDomNodes, setVirtualDomNodes] = useState(0);
  const [naiveDomNodes, setNaiveDomNodes] = useState(0);

  return (
    <div className="space-y-6">
      <Takeaway title="Memoization cannot fix this. Only rendering fewer nodes can.">
        <p>
          <code>React.memo</code>, <code>useMemo</code> and <code>useCallback</code> all attack the
          cost of <em>re-rendering</em>. The problem with a 10,000-row list is the{' '}
          <strong>first</strong> render, and specifically the 10,000 DOM nodes the browser then has
          to lay out, style and paint. There is nothing for a memo to skip.
        </p>
        <p>
          The user can see about nine rows. So render about fifteen, and fake the rest with a
          spacer div of the right height. That is all windowing is.
        </p>
      </Takeaway>

      <DemoSection
        title="10,000 products, windowed by hand"
        description="Scroll it. Then mount the naive version next to it and scroll that."
      >
        <SplitView>
          <DemoPanel
            tone="good"
            title="Virtualized — ~15 nodes in the DOM"
            footer={`Live DOM node count: ${virtualDomNodes}. Scroll position drives a slice; a spacer div gives the scrollbar its range.`}
          >
            <VirtualList onDomCount={setVirtualDomNodes} />
          </DemoPanel>

          <DemoPanel
            tone="bad"
            title="Naive — 10,000 nodes in the DOM"
            footer={
              naiveMounted
                ? `Live DOM node count: ${naiveDomNodes.toLocaleString('en-GB')}. Notice the scroll jank, and how long the button took to respond.`
                : 'Mounting this really does freeze the tab for a moment. That freeze is the point.'
            }
          >
            {naiveMounted ? (
              <NaiveList onDomCount={setNaiveDomNodes} />
            ) : (
              <div className="flex h-[320px] flex-col items-center justify-center gap-3 rounded-lg border border-dashed border-red-300 dark:border-red-900">
                <p className="max-w-xs text-center text-xs text-slate-600 dark:text-slate-400">
                  Renders all 10,000 rows. Your tab will visibly hang while React commits them.
                </p>
                <button
                  type="button"
                  onClick={() => setNaiveMounted(true)}
                  className="rounded-lg bg-red-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-red-700"
                >
                  Mount the naive list (it will hurt)
                </button>
              </div>
            )}
          </DemoPanel>
        </SplitView>
      </DemoSection>

      <Takeaway variant="warning" title="What virtualization costs you">
        <p>
          <strong>Ctrl+F stops working.</strong> The browser cannot find text that is not in the
          DOM. If your list must be searchable with find-in-page, you cannot virtualize it. There
          is no workaround; this is a genuine trade-off.
        </p>
        <p>
          <strong>Accessibility needs deliberate work.</strong> Only ~15 items exist, so a screen
          reader would announce “15 items” unless you supply{' '}
          <code>aria-setsize</code>/<code>aria-posinset</code> (this demo does). Keyboard
          navigation to an item that is not mounted needs handling too.
        </p>
        <p>
          <strong>Variable row heights are where it gets hard.</strong> This implementation assumes
          a fixed <code>ROW_HEIGHT</code>, which makes the maths trivial. Real content wraps.
          Measuring rows dynamically, caching those measurements and anchoring the scroll position
          when a measurement changes is the bulk of what TanStack Virtual / react-window actually
          do — and it is why you should use them rather than shipping this.
        </p>
      </Takeaway>
    </div>
  );
}

export default VirtualizedList;
