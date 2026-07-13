import { memo, useDeferredValue, useState, useTransition } from 'react';
import { Badge } from '@/components/ui';
import { useRenderCount } from '@/hooks';
import { DemoPanel, DemoSection, Metric, MetricGrid, SplitView, Takeaway } from '../_shared/DemoShell';
import { LARGE_CATALOGUE, formatPrice } from '../_shared/demoData';

/**
 * ============================================================================
 *  useTransition vs useDeferredValue — how they ACTUALLY differ
 * ============================================================================
 *
 * Both solve the same symptom: a slow render is blocking a fast one, so the input feels sticky.
 * Both let React interrupt and abandon the slow render when a new keystroke arrives. The
 * difference is about OWNERSHIP:
 *
 *   useTransition — YOU OWN THE setState.
 *       You have the state update in your hand and you are telling React "this one is not
 *       urgent; if something more urgent arrives, drop it and start again."
 *
 *           const [isPending, startTransition] = useTransition();
 *           setQuery(value);                       // ← URGENT: the input must update NOW
 *           startTransition(() => setResults(value)); // ← NON-URGENT: the 10k list can lag
 *
 *       You also get `isPending`, which is the honest "we are working on it" flag — genuinely
 *       useful for dimming the stale list.
 *
 *   useDeferredValue — YOU DO NOT OWN THE setState.
 *       The value arrived from somewhere you cannot touch: it came in as a PROP, or from a
 *       third-party hook, or from a library's store. You cannot wrap a setState you do not have.
 *       So instead you ask React to keep a LAGGING COPY of the value:
 *
 *           const deferredQuery = useDeferredValue(query);   // ← a copy that lags
 *           const results = useMemo(() => search(deferredQuery), [deferredQuery]);
 *
 *       React re-renders immediately with the OLD deferred value (fast), then re-renders again
 *       in the background with the new one (slow, interruptible).
 *
 * ONE-LINE ANSWER: if the setState is yours, use useTransition. If the value is handed to you,
 * use useDeferredValue. They are the same mechanism approached from the two possible sides.
 *
 * WHAT NEITHER DOES: make the slow render fast. Both are about SCHEDULING — keeping the urgent
 * update responsive while the expensive one is interrupted and retried. If the list itself is
 * genuinely too slow, the fix is to render fewer nodes (see VirtualizedList), not to schedule
 * the slowness more politely.
 */

/** Deliberately slow list: 400 rows, each doing pointless work, so a render is visibly costly. */
const SlowResults = memo(function SlowResults({ query }: { query: string }) {
  const renders = useRenderCount();

  const matches = LARGE_CATALOGUE.filter((product) =>
    product.title.toLowerCase().includes(query.toLowerCase()),
  ).slice(0, 400);

  return (
    <>
      <p className="mb-2 text-xs text-slate-500">
        {matches.length} rows rendered · this component has rendered ×{renders}
      </p>
      <ul className="max-h-56 space-y-0.5 overflow-auto">
        {matches.map((product) => (
          <SlowRow key={product.id} title={product.title} price={product.price} />
        ))}
      </ul>
    </>
  );
});

function SlowRow({ title, price }: { title: string; price: number }) {
  // Artificial cost per row. This is standing in for a real chart, a formatted table cell, a
  // markdown renderer — the thing that makes 400 rows genuinely expensive.
  const start = performance.now();
  while (performance.now() - start < 0.35) {
    /* burn ~0.35ms per row → ~140ms for the full list */
  }

  return (
    <li className="flex justify-between rounded bg-slate-50 px-2 py-0.5 text-[0.6875rem] dark:bg-slate-950/50">
      <span className="truncate text-slate-700 dark:text-slate-300">{title}</span>
      <span className="tabular-nums text-slate-500">{formatPrice(price)}</span>
    </li>
  );
}

/* ------------------------------------------------------------------ */
/* Column A: useTransition — we own the setState                       */
/* ------------------------------------------------------------------ */

function TransitionColumn() {
  const [input, setInput] = useState('');
  const [committedQuery, setCommittedQuery] = useState('');
  const [isPending, startTransition] = useTransition();

  return (
    <DemoPanel
      tone="good"
      title="useTransition — I own the setState"
      footer="Two pieces of state: the urgent one (the input) and the non-urgent one (the query the list renders from). isPending tells you a slow render is in flight."
    >
      <input
        value={input}
        onChange={(event) => {
          const next = event.target.value;

          // URGENT. Must land on this frame, or the input feels broken.
          setInput(next);

          // NON-URGENT. React may interrupt, abandon and restart this render if another
          // keystroke arrives. The old list stays on screen in the meantime.
          startTransition(() => setCommittedQuery(next));
        }}
        placeholder="Type fast — the input stays responsive"
        className="mb-2 w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-sm dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
      />

      <div className="mb-2 flex items-center gap-2">
        <Badge variant={isPending ? 'warning' : 'success'} size="sm">
          {isPending ? 'pending — rendering in background' : 'up to date'}
        </Badge>
        <span className="text-[0.6875rem] text-slate-500">
          input: “{input || '—'}” · list showing: “{committedQuery || '—'}”
        </span>
      </div>

      {/* Dimming the STALE content is the whole reason isPending exists. Without it the user
          stares at results that do not match what they typed and assumes the app is broken. */}
      <div
        className={isPending ? 'opacity-50 transition-opacity' : 'transition-opacity'}
        aria-busy={isPending}
      >
        <SlowResults query={committedQuery} />
      </div>
    </DemoPanel>
  );
}

/* ------------------------------------------------------------------ */
/* Column B: useDeferredValue — the value is handed to us              */
/* ------------------------------------------------------------------ */

/**
 * The realistic framing: this component receives `query` AS A PROP. It has no setState to wrap —
 * the state lives in the parent (or a library, or a store). `useTransition` is simply not
 * available to it. `useDeferredValue` is.
 */
function DeferredResults({ query }: { query: string }) {
  const deferredQuery = useDeferredValue(query);

  // The tell: while React is rendering the background copy, the deferred value LAGS the real one.
  // That comparison is how you build your own "isPending".
  const isStale = deferredQuery !== query;

  return (
    <>
      <div className="mb-2 flex items-center gap-2">
        <Badge variant={isStale ? 'warning' : 'success'} size="sm">
          {isStale ? 'stale — lagging behind' : 'up to date'}
        </Badge>
        <span className="text-[0.6875rem] text-slate-500">
          prop: “{query || '—'}” · deferred: “{deferredQuery || '—'}”
        </span>
      </div>

      <div
        className={isStale ? 'opacity-50 transition-opacity' : 'transition-opacity'}
        aria-busy={isStale}
      >
        <SlowResults query={deferredQuery} />
      </div>
    </>
  );
}

function DeferredColumn() {
  const [query, setQuery] = useState('');

  return (
    <DemoPanel
      tone="good"
      title="useDeferredValue — the value is handed to me"
      footer="One piece of state. The child cannot wrap the setState (it does not have it) so it lags a COPY of the prop instead. isStale is derived by comparing them."
    >
      <input
        value={query}
        onChange={(event) => setQuery(event.target.value)}
        placeholder="Type fast — same responsiveness, different mechanism"
        className="mb-2 w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-sm dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
      />

      <DeferredResults query={query} />
    </DemoPanel>
  );
}

/* ------------------------------------------------------------------ */
/* Column C: the control — no scheduling at all                        */
/* ------------------------------------------------------------------ */

function BlockingColumn() {
  const [query, setQuery] = useState('');
  const renders = useRenderCount();

  return (
    <DemoPanel
      tone="bad"
      title="Neither — everything is urgent"
      footer="Every keystroke synchronously renders 400 expensive rows before the character appears. Type quickly and the input visibly lags behind your fingers."
    >
      <input
        value={query}
        onChange={(event) => setQuery(event.target.value)}
        placeholder="Type fast — feel the input stick"
        className="mb-2 w-full rounded-lg border border-red-300 bg-white px-2.5 py-2 text-sm dark:border-red-800 dark:bg-slate-950 dark:text-slate-100"
      />

      <MetricGrid>
        <Metric label="Parent renders" value={renders} tone="bad" />
      </MetricGrid>

      <div className="mt-2">
        <SlowResults query={query} />
      </div>
    </DemoPanel>
  );
}

/* ------------------------------------------------------------------ */

export function TransitionDemo() {
  return (
    <div className="space-y-6">
      <Takeaway title="The difference in one line">
        <p>
          <strong>useTransition</strong>: you <em>own</em> the setState, so you mark it
          non-urgent. <strong>useDeferredValue</strong>: you <em>don&apos;t</em> own it — the value
          arrived as a prop or from a library — so you lag a copy of it instead.
        </p>
        <p>
          Same mechanism (interruptible background rendering), approached from the two possible
          sides. Type fast in all three boxes below; the third one is what you are trying to avoid.
        </p>
      </Takeaway>

      <DemoSection title="The same 400-row expensive list, three ways">
        <SplitView>
          <TransitionColumn />
          <DeferredColumn />
        </SplitView>
        <BlockingColumn />
      </DemoSection>

      <Takeaway variant="warning" title="What these hooks do NOT do">
        <p>
          They do not make the slow render fast. They are <strong>schedulers</strong>: they keep
          the urgent update (your keystroke) responsive while the expensive one is interrupted,
          abandoned and restarted in the background. The total work goes <em>up</em>, not down —
          React may render that list several times and throw most of them away.
        </p>
        <p>
          If the list is genuinely too slow, the real fix is to render fewer DOM nodes
          (virtualization — see the next demo) or to do less work per row. Concurrent rendering
          buys you responsiveness, not throughput. Reaching for <code>useTransition</code> to
          paper over 10,000 DOM nodes is treating the symptom.
        </p>
        <p>
          One more sharp edge: the state update inside <code>startTransition</code> must be
          synchronous. <code>startTransition(async () =&gt; …)</code> loses the transition context
          after the first <code>await</code> — for async work you want React 19&apos;s{' '}
          <code>useActionState</code>, which handles the pending state for you.
        </p>
      </Takeaway>
    </div>
  );
}

export default TransitionDemo;
