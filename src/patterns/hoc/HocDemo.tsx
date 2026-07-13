import { useCallback, useMemo, useState } from 'react';
import { Bug, ShieldCheck } from 'lucide-react';
import { Badge, Button } from '@/components/ui';
import { DemoPanel, DemoSection, SplitView, Takeaway } from '../_shared/DemoShell';
import { SMALL_CATALOGUE, formatPrice } from '../_shared/demoData';
import { withAuth } from './withAuth';
import { withErrorBoundary } from './withErrorBoundary';
import { withLogger, type LogEntry } from './withLogger';

/* ------------------------------------------------------------------ */
/* The plain component that the HOCs will wrap                         */
/* ------------------------------------------------------------------ */

interface ProductListProps {
  limit?: number;
  /** Flipped on to make the component throw during render, so the boundary HOC has a job. */
  crash?: boolean;
}

function ProductList({ limit = 4, crash = false }: ProductListProps) {
  if (crash) {
    // A render-phase throw. This is what an error boundary catches.
    throw new Error('Product feed returned malformed JSON (simulated)');
  }

  return (
    <ul className="space-y-1.5">
      {SMALL_CATALOGUE.slice(0, limit).map((product) => (
        <li
          key={product.id}
          className="flex items-center justify-between rounded-lg bg-slate-50 px-3 py-2 text-sm dark:bg-slate-950/50"
        >
          <span className="text-slate-800 dark:text-slate-200">{product.title}</span>
          <span className="font-medium tabular-nums text-slate-900 dark:text-slate-100">
            {formatPrice(product.price)}
          </span>
        </li>
      ))}
    </ul>
  );
}

/**
 * A STATIC on the wrapped component — the thing a naive HOC silently loses.
 * In a real app this is `Page.getLayout`, a router's `loader`, or `Component.fetchData`.
 */
ProductList.dataKey = 'products:featured';

/* ------------------------------------------------------------------ */
/* HOCs applied at MODULE SCOPE — read the big comment in withAuth.tsx  */
/* ------------------------------------------------------------------ */
/*
 * This is THE rule. Applying a HOC here means the resulting component type is created exactly
 * once, when this module is evaluated. React can then diff it across renders like any other
 * component and preserve its state.
 *
 * Do it inside a render function instead and you produce a brand-new type on every render;
 * React sees a different type, tears the whole subtree down and rebuilds it — losing state,
 * focus and scroll every time. The demo below lets you watch that happen.
 */
const CrashableProductList = withErrorBoundary(ProductList);

/* ------------------------------------------------------------------ */
/* 1. withLogger — mount / unmount / render count                      */
/* ------------------------------------------------------------------ */

function LoggerDemo() {
  const [logs, setLogs] = useState<LogEntry[]>([]);
  const [mounted, setMounted] = useState(true);
  const [nudge, setNudge] = useState(0);

  const sink = useCallback((entry: LogEntry) => {
    setLogs((prev) => [...prev.slice(-7), entry]);
  }, []);

  // `useMemo` here is NOT a performance optimisation — it is CORRECTNESS. `withLogger(...)`
  // returns a new component TYPE, and we are (unusually) creating it inside a component because
  // the sink is per-instance. Without the memo, every render of LoggerDemo would produce a new
  // type, React would remount the subtree, and the log would fill with MOUNTED/UNMOUNTED pairs
  // instead of render counts. This is the exact hazard the pattern warns about — memoizing the
  // type is the only reason it is survivable here, and in real code you would hoist it out.
  const LoggedProductList = useMemo(() => withLogger(ProductList, { sink }), [sink]);

  return (
    <DemoPanel
      title={
        <span className="flex items-center gap-2">
          withLogger(ProductList)
          <Badge variant="neutral" size="sm">
            displayName: {LoggedProductList.displayName}
          </Badge>
        </span>
      }
      footer="Re-render the parent → the render count climbs. Unmount → the cleanup fires."
    >
      <div className="mb-3 flex flex-wrap gap-2">
        <Button size="sm" variant="outline" onClick={() => setNudge((n) => n + 1)}>
          Re-render parent ({nudge})
        </Button>
        <Button size="sm" variant="outline" onClick={() => setMounted((m) => !m)}>
          {mounted ? 'Unmount' : 'Mount'}
        </Button>
        <Button size="sm" variant="ghost" onClick={() => setLogs([])}>
          Clear log
        </Button>
      </div>

      {mounted ? <LoggedProductList limit={2} /> : null}

      <pre
        aria-live="polite"
        className="mt-3 max-h-40 overflow-auto rounded-lg bg-slate-950 p-3 font-mono text-[0.6875rem] leading-relaxed text-slate-300"
      >
        {logs.length === 0
          ? '// lifecycle log — press a button'
          : logs
              .map(
                (entry) =>
                  `${new Date(entry.at).toLocaleTimeString('en-GB', { hour12: false })}  ${entry.message}`,
              )
              .join('\n')}
      </pre>
    </DemoPanel>
  );
}

/* ------------------------------------------------------------------ */
/* 2. withAuth — the HOC hooks cannot replace                          */
/* ------------------------------------------------------------------ */

function AuthDemo() {
  const [redirect, setRedirect] = useState<string | null>(null);

  const Guarded = useMemo(
    () => withAuth(ProductList, { redirectTo: '/login', onRedirect: setRedirect }),
    [],
  );

  const AdminOnly = useMemo(
    () =>
      withAuth(ProductList, {
        redirectTo: '/login',
        requireAdmin: true,
        onRedirect: setRedirect,
      }),
    [],
  );

  return (
    <DemoPanel
      title={
        <span className="flex items-center gap-2">
          <ShieldCheck aria-hidden="true" className="size-4" />
          withAuth(ProductList)
        </span>
      }
      footer={
        <>
          A hook can TELL you the user is logged out. Only a HOC can{' '}
          <strong>render something else instead</strong> — and hoist the statics:{' '}
          <code className="font-mono">
            withAuth(ProductList).dataKey === &quot;
            {String((Guarded as unknown as { dataKey?: string }).dataKey)}&quot;
          </code>
        </>
      }
    >
      <p className="mb-2 text-xs text-slate-600 dark:text-slate-400">
        Reads the real <code className="font-mono">AuthContext</code>. Sign in (or out) elsewhere
        in the app and this panel changes.
      </p>

      <div className="space-y-3">
        <div>
          <p className="mb-1 text-xs font-medium text-slate-500">requireAdmin: false</p>
          <Guarded limit={2} />
        </div>
        <div>
          <p className="mb-1 text-xs font-medium text-slate-500">requireAdmin: true</p>
          <AdminOnly limit={2} />
        </div>
      </div>

      {redirect ? (
        <p className="mt-2 text-xs text-slate-500">
          Last redirect requested: <code className="font-mono">{redirect}</code> (intercepted so
          the demo stays put)
        </p>
      ) : null}
    </DemoPanel>
  );
}

/* ------------------------------------------------------------------ */
/* 3. withErrorBoundary                                                */
/* ------------------------------------------------------------------ */

function ErrorBoundaryDemo() {
  const [crash, setCrash] = useState(false);

  return (
    <DemoPanel
      title={
        <span className="flex items-center gap-2">
          <Bug aria-hidden="true" className="size-4" />
          withErrorBoundary(ProductList)
        </span>
      }
      tone={crash ? 'bad' : 'neutral'}
      footer="A boundary must WRAP the thing it protects — a component cannot catch its own render error. That structural requirement is why this stays a HOC."
    >
      <div className="mb-3">
        <Button
          size="sm"
          variant={crash ? 'outline' : 'danger'}
          onClick={() => setCrash((c) => !c)}
        >
          {crash ? 'Repair the feed' : 'Break the product feed'}
        </Button>
      </div>

      {/* resetKeys: without it the boundary would stay broken even after `crash` goes false. */}
      <CrashableProductList limit={3} crash={crash} key={String(crash)} />
    </DemoPanel>
  );
}

/* ------------------------------------------------------------------ */
/* 4. The mistake: applying the HOC INSIDE render                      */
/* ------------------------------------------------------------------ */

function StatefulRow({ label }: { label: string }) {
  const [note, setNote] = useState('');
  return (
    <label className="flex items-center gap-2 text-xs">
      <span className="w-28 shrink-0 text-slate-600 dark:text-slate-400">{label}</span>
      <input
        value={note}
        onChange={(event) => setNote(event.target.value)}
        placeholder="type a gift note…"
        className="w-full rounded-md border border-slate-300 bg-white px-2 py-1 text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
      />
    </label>
  );
}

const StableWrapped = withLogger(StatefulRow, { sink: () => {} });

function HocInRenderDemo() {
  const [tick, setTick] = useState(0);

  // ☠️  THE ANTI-PATTERN, on purpose. A new component TYPE on every render of this component.
  const UnstableWrapped = withLogger(StatefulRow, { sink: () => {} });

  return (
    <DemoSection
      title="The mistake: creating the wrapped component inside render"
      description="Type your name into both inputs, then press “Re-render parent”. The unstable one is wiped; the stable one is not."
    >
      <SplitView>
        <DemoPanel
          tone="bad"
          title="const Unstable = withLogger(Row)  ← inside render"
          footer="New function object ⇒ new element type ⇒ React unmounts and remounts the whole subtree. State, focus and scroll are destroyed on every parent render."
        >
          <UnstableWrapped label="Unstable" />
        </DemoPanel>

        <DemoPanel
          tone="good"
          title="const Stable = withLogger(Row)  ← module scope"
          footer="Same type every render ⇒ React reconciles normally ⇒ state survives."
        >
          <StableWrapped label="Stable" />
        </DemoPanel>
      </SplitView>

      <Button size="sm" variant="secondary" onClick={() => setTick((t) => t + 1)}>
        Re-render parent ({tick})
      </Button>

      <Takeaway variant="warning" title="Why the state vanishes">
        <p>
          React reconciles by comparing the element <strong>type</strong> with{' '}
          <code>Object.is</code>. Calling <code>withLogger(Row)</code> during render returns a{' '}
          <em>brand-new function object</em> each time, so the type never matches the previous
          one. React does not diff mismatched types — it discards the old fiber tree and mounts a
          fresh one. Every <code>useState</code> is reset, every <code>useEffect</code> re-runs,
          the input loses focus.
        </p>
        <p>
          Identical reasoning applies to declaring a component inside another component&apos;s
          body. Both are the same bug wearing different clothes.
        </p>
      </Takeaway>
    </DemoSection>
  );
}

/* ------------------------------------------------------------------ */

export function HocDemo() {
  return (
    <div className="space-y-8">
      <Takeaway title="When to use a HOC in 2026 — and when not to">
        <p>
          <strong>Use one</strong> when the cross-cutting concern is about{' '}
          <em>rendering</em>: wrapping a subtree in an error boundary or a provider, rendering
          something else entirely (an auth redirect), or injecting props into a component you do
          not own.
        </p>
        <p>
          <strong>Do not use one</strong> to share stateful logic. That is a custom hook, and the
          hook wins on every axis: no wrapper node in the tree, no prop-name collisions, types
          that actually work, and a visible data flow. HOCs are largely{' '}
          <strong>superseded</strong> — but <code>connect()</code>, <code>withRouter()</code> and
          friends are still in production everywhere, so you must be able to read them.
        </p>
      </Takeaway>

      <DemoSection
        title="Three HOCs, three verdicts"
        description="withLogger (should be a hook), withAuth (legitimately a HOC), withErrorBoundary (can only be a HOC)."
      >
        <div className="grid gap-4 lg:grid-cols-3">
          <LoggerDemo />
          <AuthDemo />
          <ErrorBoundaryDemo />
        </div>
      </DemoSection>

      <HocInRenderDemo />
    </div>
  );
}

export default HocDemo;
