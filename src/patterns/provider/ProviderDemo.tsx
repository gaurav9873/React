import { createContext, useContext, useMemo, useState, type ReactNode } from 'react';
import { Layers } from 'lucide-react';
import { Badge } from '@/components/ui';
import { DemoPanel, DemoSection, SplitView, Takeaway } from '../_shared/DemoShell';
import { composeProviders, provider } from './composeProviders';

/* ------------------------------------------------------------------ */
/* Four little providers, standing in for the real ones                */
/* ------------------------------------------------------------------ */

const CurrencyContext = createContext<{ code: string; symbol: string }>({
  code: 'GBP',
  symbol: '£',
});
const LocaleContext = createContext('en-GB');
const StoreContext = createContext<{ name: string }>({ name: 'unknown' });

interface BasketValue {
  count: number;
  add: () => void;
}
const BasketContext = createContext<BasketValue>({ count: 0, add: () => {} });

function CurrencyProvider({
  children,
  code = 'GBP',
}: {
  children: ReactNode;
  code?: string;
}) {
  // useMemo, because this is an object literal: without it, every render of CurrencyProvider
  // hands a new reference to every consumer and re-renders all of them.
  const value = useMemo(() => ({ code, symbol: code === 'GBP' ? '£' : '$' }), [code]);
  return <CurrencyContext.Provider value={value}>{children}</CurrencyContext.Provider>;
}

function LocaleProvider({ children }: { children: ReactNode }) {
  // A primitive value needs no memo — `'en-GB' === 'en-GB'` by value.
  return <LocaleContext.Provider value="en-GB">{children}</LocaleContext.Provider>;
}

function StoreProvider({ children, name }: { children: ReactNode; name: string }) {
  const value = useMemo(() => ({ name }), [name]);
  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>;
}

function BasketProvider({ children }: { children: ReactNode }) {
  const [count, setCount] = useState(0);
  const value = useMemo<BasketValue>(
    () => ({ count, add: () => setCount((c) => c + 1) }),
    [count],
  );
  return <BasketContext.Provider value={value}>{children}</BasketContext.Provider>;
}

/* ------------------------------------------------------------------ */
/* The composed root. Note: FIRST entry = OUTERMOST provider.          */
/* ------------------------------------------------------------------ */

const AppProviders = composeProviders([
  provider(StoreProvider, { name: 'Northlight Electronics' }), // outermost
  provider(CurrencyProvider, { code: 'GBP' }),
  LocaleProvider,
  BasketProvider, // innermost — can read everything above it
]);

function Consumer() {
  const store = useContext(StoreContext);
  const currency = useContext(CurrencyContext);
  const locale = useContext(LocaleContext);
  const basket = useContext(BasketContext);

  return (
    <div className="space-y-2 text-sm">
      <p className="text-slate-800 dark:text-slate-200">
        <strong>{store.name}</strong> · {locale} · {currency.code} ({currency.symbol})
      </p>
      <p className="flex items-center gap-2">
        <Badge variant="brand">Basket: {basket.count}</Badge>
        <button
          type="button"
          onClick={basket.add}
          className="rounded-lg border border-slate-300 px-2.5 py-1 text-xs font-medium hover:bg-slate-100 dark:border-slate-700 dark:hover:bg-slate-800"
        >
          Add an item
        </button>
      </p>
      <p className="text-xs text-slate-500 dark:text-slate-400">
        One consumer, four contexts — and it cannot tell whether they were nested by hand or
        composed. That is the point: <code className="font-mono">composeProviders</code> is a pure
        readability refactor of the JSX, nothing more.
      </p>
    </div>
  );
}

/* ------------------------------------------------------------------ */

export function ProviderDemo() {
  return (
    <div className="space-y-8">
      <Takeaway title="composeProviders: a flat list instead of a pyramid">
        <p>
          <code>reduceRight</code> is the whole implementation. It builds the tree{' '}
          <em>inside out</em>, so that the first entry in the array becomes the{' '}
          <strong>outermost</strong> provider — which is what a reader of the list expects.
        </p>
      </Takeaway>

      <DemoSection title="Same tree, written two ways">
        <SplitView>
          <DemoPanel tone="bad" title="By hand — the pyramid">
            <pre className="overflow-x-auto rounded-lg bg-slate-950 p-3 font-mono text-[0.6875rem] leading-relaxed text-slate-300">
              {`<StoreProvider name="Northlight">
  <CurrencyProvider code="GBP">
    <LocaleProvider>
      <BasketProvider>
        <App />
      </BasketProvider>
    </LocaleProvider>
  </CurrencyProvider>
</StoreProvider>`}
            </pre>
            <p className="mt-2 text-xs text-slate-600 dark:text-slate-400">
              Add one provider: re-indent everything, and hope the closing tags still line up.
            </p>
          </DemoPanel>

          <DemoPanel tone="good" title="composeProviders — the list">
            <pre className="overflow-x-auto rounded-lg bg-slate-950 p-3 font-mono text-[0.6875rem] leading-relaxed text-slate-300">
              {`const AppProviders = composeProviders([
  provider(StoreProvider, { name: 'Northlight' }),
  provider(CurrencyProvider, { code: 'GBP' }),
  LocaleProvider,
  BasketProvider,
]);

<AppProviders><App /></AppProviders>`}
            </pre>
            <p className="mt-2 text-xs text-slate-600 dark:text-slate-400">
              Add one provider: add one line. The diff says exactly what changed.
            </p>
          </DemoPanel>
        </SplitView>
      </DemoSection>

      <DemoSection
        title="It really runs"
        description="Rendered through the composed AppProviders above."
      >
        <DemoPanel
          title={
            <span className="flex items-center gap-2">
              <Layers aria-hidden="true" className="size-4" />
              &lt;AppProviders&gt;
            </span>
          }
        >
          <AppProviders>
            <Consumer />
          </AppProviders>
        </DemoPanel>
      </DemoSection>

      <Takeaway variant="warning" title="Two honest caveats">
        <p>
          <strong>Order still matters, and the flat list hides that.</strong> The array{' '}
          <em>looks</em> sortable. It is not. If <code>AuthProvider</code> calls{' '}
          <code>useQuery</code>, it must appear <em>after</em> <code>QueryClientProvider</code> in
          the list, because later = further inside. Reordering two lines here is a real change,
          and it will fail at runtime with a bewildering “no QueryClient set” error.
        </p>
        <p>
          <strong>This fixes readability, not performance.</strong> Nesting providers costs
          essentially nothing. What costs you is a provider whose <code>value</code> is a fresh
          object every render — see the Context Split demo in the Performance Lab. Flattening a
          pyramid of badly-memoized providers just gives you a tidier list of the same problem.
        </p>
      </Takeaway>
    </div>
  );
}

export default ProviderDemo;
