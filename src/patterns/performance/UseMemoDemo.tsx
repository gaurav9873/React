import { useMemo, useRef, useState } from 'react';
import { Button } from '@/components/ui';
import { useRenderCount } from '@/hooks';
import { DemoPanel, DemoSection, Metric, MetricGrid, Takeaway } from '../_shared/DemoShell';
import { LARGE_CATALOGUE, formatPrice, type DemoProduct } from '../_shared/demoData';

/**
 * useMemo — caching an expensive COMPUTATION between renders.
 *
 * The rule is simple and the misuse is rampant. `useMemo(fn, deps)` re-runs `fn` only when a dep
 * changes; otherwise it hands back the previous result. Two legitimate reasons to use it:
 *
 *   1. THE COMPUTATION IS GENUINELY EXPENSIVE. That is this demo: filter + sort 10,000 products.
 *   2. THE RESULT'S IDENTITY MATTERS. The value is an object/array that feeds a `React.memo`
 *      child, a context value, or another hook's dep array. Even a cheap computation must be
 *      memoized then — not for speed, but so that downstream identity checks work. (Arguably the
 *      MORE common legitimate reason.)
 *
 * Everything else is cargo cult, and the honest comment at the bottom says so with numbers.
 */

const SORTS = ['price-asc', 'price-desc', 'rating'] as const;
type SortKey = (typeof SORTS)[number];

/** Deliberately expensive: filter 10k, then sort. The sort dominates. */
function computeExpensive(query: string, sort: SortKey): { items: DemoProduct[]; ms: number } {
  const started = performance.now();

  const filtered = LARGE_CATALOGUE.filter((product) =>
    product.title.toLowerCase().includes(query.toLowerCase()),
  );

  const sorted = [...filtered].sort((a, b) => {
    if (sort === 'price-asc') return a.price - b.price;
    if (sort === 'price-desc') return b.price - a.price;
    return b.rating - a.rating;
  });

  // A little extra work so the cost is visible on a fast machine. In real code this is your
  // 10,000-row grouping, your date parsing, your currency conversion — the thing that is
  // genuinely slow, not a `.map()` over twelve items.
  let checksum = 0;
  for (const product of sorted) {
    checksum += product.price * product.rating;
  }
  void checksum;

  return { items: sorted.slice(0, 5), ms: performance.now() - started };
}

export function UseMemoDemo() {
  const [query, setQuery] = useState('');
  const [sort, setSort] = useState<SortKey>('price-asc');
  const [unrelated, setUnrelated] = useState(0);
  const [memoOn, setMemoOn] = useState(true);

  const renders = useRenderCount();

  // Cumulative cost, so you can watch the wasted milliseconds pile up while clicking a button
  // that has NOTHING to do with the product list.
  const totalMs = useRef(0);
  const computeCount = useRef(0);

  /**
   * THE MEMO.
   *
   * The real dependencies are `[query, sort]` — precisely the inputs the computation reads.
   * `unrelated` is NOT among them, so clicking "Unrelated re-render" re-renders this component
   * but does not re-run the 10,000-item sort: React hands back the cached array.
   *
   * `bust` is the demo's off-switch, and it is a legitimate trick to know: it is `0` when the
   * memo is on (constant ⇒ never invalidates) and the current render count when the memo is off
   * (different every render ⇒ invalidates every render). One code path, and the "no memo"
   * behaviour is exactly "the deps change every render" — which is what an accidental object
   * dependency does to you in real code.
   */
  const bust = memoOn ? 0 : renders;

  const result = useMemo(() => {
    const computed = computeExpensive(query, sort);
    totalMs.current += computed.ms;
    computeCount.current += 1;
    return computed;
  }, [query, sort, bust]);

  return (
    <div className="space-y-6">
      <Takeaway title="The point is not that sorting 10k items is slow. It is that you did it for nothing.">
        <p>
          Press <strong>Unrelated re-render</strong> repeatedly. With the memo ON, the
          “computations” counter does not move — React reuses the cached array. With it OFF, every
          click re-sorts 10,000 products to produce a byte-identical result.
        </p>
      </Takeaway>

      <div className="flex flex-wrap items-end gap-3">
        <label className="space-y-1">
          <span className="block text-xs font-medium text-slate-600 dark:text-slate-400">
            Filter (a real dependency)
          </span>
          <input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="e.g. nova"
            className="rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-sm dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
          />
        </label>

        <label className="space-y-1">
          <span className="block text-xs font-medium text-slate-600 dark:text-slate-400">
            Sort (a real dependency)
          </span>
          <select
            value={sort}
            onChange={(event) => setSort(event.target.value as SortKey)}
            className="rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-sm dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
          >
            {SORTS.map((option) => (
              <option key={option} value={option}>
                {option}
              </option>
            ))}
          </select>
        </label>

        <Button size="sm" variant="secondary" onClick={() => setUnrelated((n) => n + 1)}>
          Unrelated re-render ({unrelated})
        </Button>

        <label className="flex cursor-pointer items-center gap-2 pb-2 text-sm text-slate-700 dark:text-slate-300">
          <input
            type="checkbox"
            checked={memoOn}
            onChange={(event) => {
              totalMs.current = 0;
              computeCount.current = 0;
              setMemoOn(event.target.checked);
            }}
            className="size-4 rounded border-slate-300 dark:border-slate-700"
          />
          useMemo ON
        </label>
      </div>

      <MetricGrid>
        <Metric label="Renders" value={renders} />
        <Metric
          label="Computations run"
          value={computeCount.current}
          tone={memoOn ? 'good' : 'bad'}
          hint={memoOn ? 'only when query/sort change' : 'every single render'}
        />
        <Metric
          label="Last computation"
          value={`${result.ms.toFixed(1)} ms`}
          hint="filter + sort of 10,000 products"
        />
        <Metric
          label="Total time spent"
          value={`${totalMs.current.toFixed(0)} ms`}
          tone={memoOn ? 'good' : 'bad'}
          hint="cumulative — watch it climb with the memo off"
        />
      </MetricGrid>

      <DemoSection title="Top 5 of 10,000">
        <DemoPanel
          tone={memoOn ? 'good' : 'bad'}
          title={memoOn ? 'useMemo([query, sort])' : 'No memo — recomputed on every render'}
          footer={
            memoOn
              ? 'The cached array is returned by identity, so a React.memo child downstream would also bail out.'
              : 'And because the array is a NEW reference every render, every memoized child downstream re-renders too.'
          }
        >
          <ul className="space-y-1">
            {result.items.map((product) => (
              <li
                key={product.id}
                className="flex items-center justify-between rounded-lg bg-slate-50 px-3 py-1.5 text-xs dark:bg-slate-950/50"
              >
                <span className="text-slate-800 dark:text-slate-200">{product.title}</span>
                <span className="tabular-nums text-slate-500">
                  {formatPrice(product.price)} · ★{product.rating.toFixed(1)}
                </span>
              </li>
            ))}
          </ul>
        </DemoPanel>
      </DemoSection>

      <Takeaway variant="warning" title="useMemo is NOT free — and memoizing a cheap computation is a net loss">
        <p>
          Every <code>useMemo</code> costs you: a closure allocated on every render, a dep array
          allocated and compared on every render, and the memoized value held in memory for the
          life of the component. Do this —
        </p>
        <p>
          <code>const total = useMemo(() =&gt; a + b, [a, b]);</code>
        </p>
        <p>
          — and you have made your app <em>slower</em>. The addition costs nanoseconds; the memo
          machinery costs more than the addition. The same goes for{' '}
          <code>useMemo(() =&gt; items.length, [items])</code> and{' '}
          <code>useMemo(() =&gt; `${'{'}first{'}'} ${'{'}last{'}'}`, [first, last])</code>.
        </p>
        <p>
          <strong>Memoize when:</strong> (a) the computation is genuinely expensive — you have{' '}
          <em>measured</em> it, as this demo does; or (b) the result is an object/array whose{' '}
          <em>identity</em> feeds a <code>React.memo</code> child, a context value, or another
          hook&apos;s dep array. Reason (b) is the more common legitimate one, and it is about
          correctness of downstream bail-outs, not about the cost of the computation itself.
        </p>
        <p>
          And note what the React Compiler changes here: it memoizes automatically and correctly,
          which makes most hand-written <code>useMemo</code>/<code>useCallback</code> redundant.
          You still need to understand <em>why</em> they existed — that is what this demo is for —
          but the future is fewer of them, not more.
        </p>
      </Takeaway>
    </div>
  );
}

export default UseMemoDemo;
