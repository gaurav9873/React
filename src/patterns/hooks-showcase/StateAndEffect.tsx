import { useEffect, useState } from 'react';
import { Button } from '@/components/ui';
import { useRenderCount } from '@/hooks';
import { DemoPanel, DemoSection, Metric, MetricGrid, SplitView, Takeaway } from '../_shared/DemoShell';
import { makeProducts } from '../_shared/demoData';

/* ================================================================== */
/* useState                                                            */
/* ================================================================== */

/**
 * LAZY INITIALISATION.
 *
 *     useState(expensiveInit())      ← calls expensiveInit() on EVERY render, throws the result
 *                                      away on all but the first. React does not "know" not to
 *                                      call it — the call happens before useState even runs.
 *     useState(() => expensiveInit()) ← React calls the function ONCE, on mount.
 *
 * The counter below proves it: with lazy init off, the "initialiser calls" number climbs every
 * time you press the button. The value is discarded every single time.
 */
let eagerCalls = 0;
let lazyCalls = 0;

function buildInitialCart(eager: boolean) {
  if (eager) eagerCalls += 1;
  else lazyCalls += 1;
  // Stand-in for something genuinely costly: parsing a big localStorage blob, seeding a store.
  return makeProducts(2000).slice(0, 3);
}

function LazyInitDemo() {
  const [, force] = useState(0);

  // ❌ EAGER: buildInitialCart(true) is evaluated on every render, before useState is called.
  const [eagerCart] = useState(buildInitialCart(true));

  // ✅ LAZY: React invokes the function only on the first render.
  const [lazyCart] = useState(() => buildInitialCart(false));

  return (
    <DemoPanel
      title="useState — lazy initialisation"
      footer="The eager counter climbs on every render. The work is done, then thrown away."
    >
      <MetricGrid>
        <Metric
          label="Eager initialiser calls"
          value={eagerCalls}
          tone="bad"
          hint="useState(build())"
        />
        <Metric
          label="Lazy initialiser calls"
          value={lazyCalls}
          tone="good"
          hint="useState(() => build())"
        />
      </MetricGrid>
      <p className="mt-2 text-xs text-slate-500">
        Both carts hold {eagerCart.length}/{lazyCart.length} items — identical result, very
        different cost.
      </p>
      <Button size="sm" variant="outline" className="mt-2" onClick={() => force((n) => n + 1)}>
        Re-render
      </Button>
    </DemoPanel>
  );
}

/**
 * THE STALE CLOSURE — the single most-asked React bug.
 *
 * `setCount(count + 1)` reads `count` from the CLOSURE of the render in which the handler was
 * created. Call it three times in one handler and all three read the SAME `count` (say, 0), so
 * all three schedule "set it to 1". You get 1, not 3.
 *
 * `setCount(c => c + 1)` — the FUNCTIONAL UPDATE — asks React to compute the next value from the
 * LATEST state at the time it is applied, not from the value captured in the closure. All three
 * queue up and compose: 0 → 1 → 2 → 3.
 *
 * This also matters inside setInterval/setTimeout/event handlers registered once, where the
 * closure is not just one render stale but hundreds.
 *
 * RULE: if the next state depends on the previous state, use the functional form. Always.
 */
function StaleClosureDemo() {
  const [stale, setStale] = useState(0);
  const [fresh, setFresh] = useState(0);

  return (
    <DemoPanel
      tone="bad"
      title="useState — the stale-closure trap"
      footer="Both buttons call their setter three times. Only one of them actually adds three."
    >
      <div className="space-y-3">
        <div className="flex items-center justify-between gap-3">
          <code className="font-mono text-xs text-red-600 dark:text-red-400">
            setCount(count + 1) ×3
          </code>
          <span className="flex items-center gap-2">
            <span className="font-mono tabular-nums text-lg text-red-600 dark:text-red-400">
              {stale}
            </span>
            <Button
              size="sm"
              variant="outline"
              onClick={() => {
                // All three read the same `stale` from this render's closure.
                setStale(stale + 1);
                setStale(stale + 1);
                setStale(stale + 1);
              }}
            >
              +3?
            </Button>
          </span>
        </div>

        <div className="flex items-center justify-between gap-3">
          <code className="font-mono text-xs text-emerald-600 dark:text-emerald-400">
            setCount(c =&gt; c + 1) ×3
          </code>
          <span className="flex items-center gap-2">
            <span className="font-mono tabular-nums text-lg text-emerald-600 dark:text-emerald-400">
              {fresh}
            </span>
            <Button
              size="sm"
              variant="outline"
              onClick={() => {
                // Each update is computed from the result of the previous one.
                setFresh((c) => c + 1);
                setFresh((c) => c + 1);
                setFresh((c) => c + 1);
              }}
            >
              +3
            </Button>
          </span>
        </div>
      </div>

      <p className="mt-3 text-xs text-slate-600 dark:text-slate-400">
        The first button adds <strong>1</strong>. It is not a batching bug — batching is what makes
        it visible. The three calls all closed over the same value.
      </p>
    </DemoPanel>
  );
}

/* ================================================================== */
/* useEffect                                                           */
/* ================================================================== */

/**
 * THE THREE DEPENDENCY FORMS — and they are three different things, not two.
 *
 *   useEffect(fn)          NO dep array   → runs after EVERY render. Almost always a mistake;
 *                                           legitimate for instrumentation (see useWhyDidYouUpdate).
 *   useEffect(fn, [])      EMPTY array    → runs once, after mount. Cleanup runs on unmount.
 *   useEffect(fn, [a, b])  DEPS           → runs after mount, and after any render where `a` or `b`
 *                                           changed (Object.is comparison).
 *
 * THE CLEANUP RULE THAT PEOPLE GET WRONG:
 * The cleanup does NOT only run on unmount. It runs BEFORE EVERY RE-RUN of the effect, and then
 * once more on unmount. Mentally, an effect with deps is:
 *
 *     [render 1]  effect(a=1)
 *     [render 2]  cleanup(a=1)  →  effect(a=2)      ← cleanup FIRST, then the new effect
 *     [unmount]   cleanup(a=2)
 *
 * That is why the cleanup must undo exactly what the effect just did — unsubscribe the
 * subscription it made, abort the request it started, clear the timer it set. If it does not,
 * you get N subscriptions after N renders.
 *
 * And in development StrictMode runs mount → unmount → mount, deliberately, to catch effects
 * whose cleanup is missing or wrong. If your effect breaks under StrictMode, StrictMode is not
 * the bug.
 */
function EffectLifecycleDemo() {
  const [productId, setProductId] = useState(1);
  const [log, setLog] = useState<string[]>([]);
  const renders = useRenderCount();

  const push = (line: string) => setLog((prev) => [...prev.slice(-7), line]);

  useEffect(() => {
    push(`▶ subscribe to stock updates for product #${productId}`);

    // The cleanup: runs BEFORE the next run of this effect (when productId changes) and on
    // unmount. Without it, switching products five times leaves five live subscriptions, all
    // writing to the same state.
    return () => push(`■ unsubscribe from product #${productId}`);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [productId]);

  return (
    <DemoPanel
      title="useEffect — the cleanup runs before EVERY re-run, not just on unmount"
      footer="Switch products and read the log: unsubscribe(old) fires BEFORE subscribe(new)."
    >
      <div className="mb-2 flex flex-wrap items-center gap-2">
        {[1, 2, 3].map((id) => (
          <Button
            key={id}
            size="sm"
            variant={productId === id ? 'primary' : 'outline'}
            onClick={() => setProductId(id)}
          >
            Product #{id}
          </Button>
        ))}
        <span className="text-xs text-slate-500">renders: {renders}</span>
      </div>

      <pre
        aria-live="polite"
        className="max-h-40 overflow-auto rounded-lg bg-slate-950 p-3 font-mono text-[0.6875rem] leading-relaxed text-slate-300"
      >
        {log.length === 0 ? '// mounting…' : log.join('\n')}
      </pre>
    </DemoPanel>
  );
}

function DepsFormsDemo() {
  const [tick, setTick] = useState(0);
  const [everyRender, setEveryRender] = useState(0);
  const [onceOnly, setOnceOnly] = useState(0);
  const [onDep, setOnDep] = useState(0);
  const [dep, setDep] = useState('a');

  // NO array — after every single render. (Guarded with a functional update so it does not
  // loop: setting state here would re-render, which would run the effect again…)
  useEffect(() => {
    setEveryRender((n) => n + 1);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  });

  // EMPTY array — once, on mount.
  useEffect(() => {
    setOnceOnly((n) => n + 1);
  }, []);

  // WITH deps — on mount, and whenever `dep` changes.
  useEffect(() => {
    setOnDep((n) => n + 1);
  }, [dep]);

  return (
    <DemoPanel
      title="useEffect — no array vs [] vs [deps]"
      footer="Three different things, not two. “No array” is not “empty array”."
    >
      <MetricGrid>
        <Metric label="useEffect(fn)" value={everyRender} tone="bad" hint="every render" />
        <Metric label="useEffect(fn, [])" value={onceOnly} tone="good" hint="once, on mount" />
        <Metric label="useEffect(fn, [dep])" value={onDep} hint={`dep is "${dep}"`} />
        <Metric label="Renders" value={tick} />
      </MetricGrid>

      <div className="mt-3 flex gap-2">
        <Button size="sm" variant="outline" onClick={() => setTick((n) => n + 1)}>
          Re-render (dep unchanged)
        </Button>
        <Button size="sm" variant="outline" onClick={() => setDep((d) => (d === 'a' ? 'b' : 'a'))}>
          Change the dep
        </Button>
      </div>
      <p className="mt-2 text-[0.6875rem] text-slate-500">
        Counts are doubled in dev — StrictMode runs everything twice on purpose.
      </p>
    </DemoPanel>
  );
}

/* ================================================================== */

export function StateAndEffectShowcase() {
  return (
    <div className="space-y-8">
      <DemoSection
        title="useState"
        description="Lazy initialisation, functional updates, and the stale-closure trap."
      >
        <SplitView>
          <LazyInitDemo />
          <StaleClosureDemo />
        </SplitView>
      </DemoSection>

      <DemoSection
        title="useEffect"
        description="Dependency forms, and the cleanup rule that everyone gets wrong."
      >
        <SplitView>
          <EffectLifecycleDemo />
          <DepsFormsDemo />
        </SplitView>
      </DemoSection>

      <Takeaway variant="warning" title="You probably don't need an effect">
        <p>
          The most valuable thing to say about <code>useEffect</code> in an interview is when{' '}
          <em>not</em> to use it. An effect is for <strong>synchronising with an external
          system</strong> — the DOM, a subscription, a network request, a browser API.
        </p>
        <p>
          It is <strong>not</strong> for: deriving state from other state (compute it during
          render), transforming data for display (compute it during render, memoize if slow),
          resetting state when a prop changes (use a <code>key</code>), or responding to a user
          event (do it in the handler). Every one of those, done in an effect, costs you an extra
          render pass and introduces a window where the UI is inconsistent.
        </p>
      </Takeaway>
    </div>
  );
}

export default StateAndEffectShowcase;
