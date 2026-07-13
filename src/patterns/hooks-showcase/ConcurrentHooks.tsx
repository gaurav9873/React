import {
  useCallback,
  useDeferredValue,
  useState,
  useSyncExternalStore,
  useTransition,
} from 'react';
import { Wifi, WifiOff } from 'lucide-react';
import { Badge, Button } from '@/components/ui';
import { useRenderCount } from '@/hooks';
import { DemoPanel, DemoSection, Metric, MetricGrid, SplitView, Takeaway } from '../_shared/DemoShell';
import { LARGE_CATALOGUE, SMALL_CATALOGUE, formatPrice } from '../_shared/demoData';
import { cartStore, selectItemCount, selectTotal } from './cartStore';

/* ================================================================== */
/* useTransition + useDeferredValue (summary — the side-by-side proof  */
/* lives in the Performance Lab)                                       */
/* ================================================================== */

function SlowList({ query }: { query: string }) {
  const matches = LARGE_CATALOGUE.filter((product) =>
    product.title.toLowerCase().includes(query.toLowerCase()),
  ).slice(0, 150);

  return (
    <ul className="max-h-40 space-y-0.5 overflow-auto">
      {matches.map((product) => {
        // Artificial per-row cost, so the render is genuinely slow enough to see.
        const start = performance.now();
        while (performance.now() - start < 0.4) {
          /* burn */
        }
        return (
          <li
            key={product.id}
            className="flex justify-between rounded bg-slate-50 px-2 py-0.5 text-[0.6875rem] dark:bg-slate-950/50"
          >
            <span className="truncate text-slate-700 dark:text-slate-300">{product.title}</span>
            <span className="tabular-nums text-slate-500">{formatPrice(product.price)}</span>
          </li>
        );
      })}
    </ul>
  );
}

function TransitionSummary() {
  const [input, setInput] = useState('');
  const [query, setQuery] = useState('');
  const [isPending, startTransition] = useTransition();

  return (
    <DemoPanel
      title="useTransition — I own the setState, so I mark it non-urgent"
      footer="setInput is urgent (the character must appear NOW). setQuery is wrapped in startTransition, so React can interrupt and abandon that render when the next keystroke arrives."
    >
      <input
        value={input}
        onChange={(event) => {
          setInput(event.target.value); // urgent
          startTransition(() => setQuery(event.target.value)); // interruptible
        }}
        placeholder="Type quickly…"
        className="mb-2 w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-sm dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
      />
      <Badge variant={isPending ? 'warning' : 'success'} size="sm">
        {isPending ? 'isPending — rendering in the background' : 'up to date'}
      </Badge>
      <div className={isPending ? 'mt-2 opacity-50' : 'mt-2'}>
        <SlowList query={query} />
      </div>
    </DemoPanel>
  );
}

function DeferredSummary() {
  const [query, setQuery] = useState('');
  // The value is treated as if it came from outside: we lag a copy of it.
  const deferred = useDeferredValue(query);
  const isStale = deferred !== query;

  return (
    <DemoPanel
      title="useDeferredValue — I do NOT own the setState, so I lag a copy"
      footer="Use this when the value arrives as a PROP or from a library — there is no setState for you to wrap. Derive `isStale` by comparing the deferred value with the real one."
    >
      <input
        value={query}
        onChange={(event) => setQuery(event.target.value)}
        placeholder="Type quickly…"
        className="mb-2 w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-sm dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
      />
      <Badge variant={isStale ? 'warning' : 'success'} size="sm">
        {isStale ? `stale — showing "${deferred || '—'}"` : 'up to date'}
      </Badge>
      <div className={isStale ? 'mt-2 opacity-50' : 'mt-2'}>
        <SlowList query={deferred} />
      </div>
    </DemoPanel>
  );
}

/* ================================================================== */
/* useSyncExternalStore                                                */
/* ================================================================== */

/**
 * ============================================================================
 *  useSyncExternalStore — and the TEARING problem it exists to solve
 * ============================================================================
 *
 * WHAT IT IS FOR: subscribing to state that lives OUTSIDE React — a Redux/Zustand store, a
 * browser API (`navigator.onLine`, `matchMedia`, `localStorage`), a websocket, anything with a
 * subscribe/getSnapshot shape.
 *
 * WHY NOT JUST useState + useEffect? That is what everyone did before React 18, and it is
 * *almost* right:
 *
 *     const [online, setOnline] = useState(navigator.onLine);
 *     useEffect(() => {
 *       const update = () => setOnline(navigator.onLine);
 *       window.addEventListener('online', update);
 *       …
 *     }, []);
 *
 * Two real bugs hide in there:
 *
 *   1. THE SUBSCRIPTION GAP. The initial value is read during render; the listener is attached
 *      after the commit. Anything that changes in between is missed, silently and forever.
 *
 *   2. TEARING — the reason this hook exists at all.
 *      In CONCURRENT React, a single render pass can be INTERRUPTED, paused, and resumed. If the
 *      external store changes DURING that pause, then components rendered before the pause show
 *      the OLD value and components rendered after it show the NEW one — in the same commit, on
 *      the same screen. The UI has literally torn: the header says "3 items", the cart page says
 *      "4 items", and both are "correct".
 *
 *      This cannot happen with React state, because React state is versioned with the render.
 *      It absolutely can happen with an external store, which has no idea a render is in flight.
 *
 *      `useSyncExternalStore` closes it: React re-reads the snapshot at the end of the render and,
 *      if it changed, throws that render away and re-renders synchronously with a consistent
 *      value. "Sync" in the name means *consistent*, not *synchronous*.
 *
 * This hook is why Redux, Zustand, Jotai and MobX all work correctly in React 18+ — they all
 * migrated onto it. You will rarely call it directly; you should absolutely be able to explain it.
 */

/** Subscribe to the cart store. Three components below do this INDEPENDENTLY — no props, no context. */
function useCartSnapshot() {
  return useSyncExternalStore(
    cartStore.subscribe, // (listener) => unsubscribe
    cartStore.getSnapshot, // must return a CACHED reference — see cartStore.ts
    cartStore.getServerSnapshot, // used on the server / during hydration
  );
}

function CartBadge() {
  const snapshot = useCartSnapshot();
  const renders = useRenderCount();
  const count = selectItemCount(snapshot);

  return (
    <div className="flex items-center justify-between rounded-lg bg-slate-50 px-3 py-2 text-xs dark:bg-slate-950/50">
      <span className="text-slate-700 dark:text-slate-300">Header badge (subscribed)</span>
      <span className="flex items-center gap-2">
        <Badge variant="brand" size="sm">
          {count} {count === 1 ? 'item' : 'items'}
        </Badge>
        <span className="font-mono tabular-nums text-slate-400">×{renders}</span>
      </span>
    </div>
  );
}

function CartTotal() {
  const snapshot = useCartSnapshot();
  const renders = useRenderCount();

  return (
    <div className="flex items-center justify-between rounded-lg bg-slate-50 px-3 py-2 text-xs dark:bg-slate-950/50">
      <span className="text-slate-700 dark:text-slate-300">Mini-cart total (subscribed)</span>
      <span className="flex items-center gap-2">
        <span className="font-semibold tabular-nums text-slate-900 dark:text-slate-100">
          {formatPrice(selectTotal(snapshot))}
        </span>
        <span className="font-mono tabular-nums text-slate-400">×{renders}</span>
      </span>
    </div>
  );
}

function StoreDemo() {
  const snapshot = useCartSnapshot();

  return (
    <DemoPanel
      title="useSyncExternalStore — a store with no React in it"
      footer="Two components subscribe independently: no props, no context, no provider. This is Zustand, in about 60 lines."
    >
      <div className="mb-3 flex flex-wrap gap-1.5">
        {SMALL_CATALOGUE.slice(0, 3).map((product) => (
          <Button
            key={product.id}
            size="sm"
            variant="outline"
            onClick={() =>
              cartStore.add({ id: product.id, title: product.title, price: product.price })
            }
          >
            + {product.title.split(' ').slice(0, 2).join(' ')}
          </Button>
        ))}
        <Button size="sm" variant="ghost" onClick={() => cartStore.clear()}>
          Clear
        </Button>
      </div>

      <div className="space-y-1">
        <CartBadge />
        <CartTotal />
      </div>

      <MetricGrid>
        <Metric label="Lines in the store" value={snapshot.items.length} />
        <Metric label="Live subscribers" value={cartStore.listenerCount()} />
      </MetricGrid>
    </DemoPanel>
  );
}

/**
 * The other classic use: a BROWSER API as an external store. `navigator.onLine` is state that
 * lives outside React and changes without React's knowledge — the exact definition of an external
 * store.
 *
 * The callbacks are memoized with `useCallback`. They must be STABLE: React re-subscribes
 * whenever the `subscribe` function's identity changes, so an inline arrow here would unsubscribe
 * and resubscribe on every single render.
 */
function useOnlineStatus(): boolean {
  const subscribe = useCallback((listener: () => void) => {
    window.addEventListener('online', listener);
    window.addEventListener('offline', listener);
    return () => {
      window.removeEventListener('online', listener);
      window.removeEventListener('offline', listener);
    };
  }, []);

  return useSyncExternalStore(
    subscribe,
    () => navigator.onLine, // a boolean: a primitive, so the "cached reference" rule is free
    () => true, // server: assume online, so the SSR markup is the optimistic one
  );
}

function OnlineDemo() {
  const online = useOnlineStatus();

  return (
    <DemoPanel
      title="useSyncExternalStore — a browser API is an external store too"
      tone={online ? 'good' : 'bad'}
      footer="Toggle your wifi, or use DevTools → Network → Offline. navigator.onLine changes without React's knowledge — that is exactly what makes it 'external'."
    >
      <div className="flex items-center gap-3">
        {online ? (
          <Wifi aria-hidden="true" className="size-8 text-emerald-500" />
        ) : (
          <WifiOff aria-hidden="true" className="size-8 text-red-500" />
        )}
        <div>
          <p
            aria-live="polite"
            className="text-sm font-semibold text-slate-900 dark:text-slate-100"
          >
            {online ? 'Online' : 'Offline — checkout is disabled'}
          </p>
          <p className="text-xs text-slate-500">
            Snapshot is a primitive (<code className="font-mono">boolean</code>), so the
            cached-reference rule costs nothing here.
          </p>
        </div>
      </div>
    </DemoPanel>
  );
}

/* ================================================================== */

export function ConcurrentHooksShowcase() {
  return (
    <div className="space-y-8">
      <DemoSection
        title="useTransition · useDeferredValue"
        description="Both make a slow render interruptible. The difference is whether the setState is yours."
      >
        <SplitView>
          <TransitionSummary />
          <DeferredSummary />
        </SplitView>
      </DemoSection>

      <DemoSection
        title="useSyncExternalStore"
        description="Subscribing to state that lives outside React — and the tearing problem in concurrent React that this hook exists to solve."
      >
        <SplitView>
          <StoreDemo />
          <OnlineDemo />
        </SplitView>
      </DemoSection>

      <Takeaway title="Tearing, in one paragraph">
        <p>
          Concurrent React can <strong>pause a render half-way through</strong> and resume it later.
          If an external store changes during that pause, components rendered before the pause show
          the old value and components rendered after it show the new one —{' '}
          <em>in the same commit</em>. The header says “3 items”, the cart says “4”. That is
          tearing, and it cannot happen with React state (which is versioned with the render) but
          absolutely can happen with a store that has never heard of React.
        </p>
        <p>
          <code>useSyncExternalStore</code> re-reads the snapshot at the end of the render and, if
          it moved, discards that render and re-renders synchronously with a consistent value. The
          “sync” means <em>consistent</em>, not <em>synchronous</em>. Redux, Zustand, Jotai and
          MobX all migrated onto it for exactly this reason.
        </p>
      </Takeaway>

      <Takeaway variant="warning" title="The two rules you must not break">
        <p>
          <strong>1. getSnapshot MUST return a cached reference.</strong> Return{' '}
          <code>&#123; ...state &#125;</code> and React re-renders forever — it compares snapshots
          with <code>Object.is</code>, sees a new object every time, and throws “The result of
          getSnapshot should be cached to avoid an infinite loop.”
        </p>
        <p>
          <strong>2. subscribe MUST be stable.</strong> React re-subscribes whenever its identity
          changes. An inline arrow means unsubscribe/resubscribe on every render — hoist it to
          module scope or wrap it in <code>useCallback</code> with an empty dep array.
        </p>
      </Takeaway>
    </div>
  );
}

export default ConcurrentHooksShowcase;
