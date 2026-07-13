import { useCallback, useState } from 'react';
import { Bell, Heart, Search } from 'lucide-react';
import { Badge, Button, Spinner } from '@/components/ui';
import { DemoPanel, DemoSection, SplitView, Takeaway } from '../_shared/DemoShell';
import { SMALL_CATALOGUE, formatPrice, type DemoProduct } from '../_shared/demoData';
import { DataFetcher } from './DataFetcher';
import { MouseTracker } from './MouseTracker';
import { Toggle } from './Toggle';

/* ------------------------------------------------------------------ */
/* 1. MouseTracker → a product-image zoom lens                         */
/* ------------------------------------------------------------------ */

function ZoomLensDemo() {
  return (
    <DemoPanel
      title="MouseTracker — children as a function"
      footer="MouseTracker owns the pointer state AND renders the tracking surface. The lens, the crosshair and the readout below were all written by the consumer."
    >
      <MouseTracker className="relative aspect-[16/9] cursor-crosshair overflow-hidden rounded-lg bg-gradient-to-br from-brand-200 via-slate-200 to-slate-400 dark:from-brand-900 dark:via-slate-800 dark:to-slate-900">
        {({ x, y, ratioX, ratioY, isInside }) => (
          <>
            <div
              aria-hidden="true"
              className="pointer-events-none absolute size-24 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white/90 shadow-lg backdrop-blur-[1px] transition-opacity"
              style={{
                left: x,
                top: y,
                opacity: isInside ? 1 : 0,
                background: `radial-gradient(circle, rgba(255,255,255,0.35), transparent 70%)`,
              }}
            />
            <p className="absolute bottom-2 left-2 rounded-md bg-slate-950/70 px-2 py-1 font-mono text-[0.6875rem] text-slate-100 tabular-nums">
              {isInside
                ? `x:${x} y:${y} • ratio ${ratioX.toFixed(2)},${ratioY.toFixed(2)}`
                : 'move the pointer over the image'}
            </p>
          </>
        )}
      </MouseTracker>
    </DemoPanel>
  );
}

/* ------------------------------------------------------------------ */
/* 2. Toggle → one behaviour, three completely different renderings    */
/* ------------------------------------------------------------------ */

function ToggleDemo() {
  return (
    <DemoPanel
      title="Toggle — headless: same state machine, three UIs"
      footer="The component renders nothing of its own. Prop getters (getTogglerProps) mean the consumer picks the markup but cannot forget aria-pressed."
    >
      <div className="flex flex-wrap items-center gap-4">
        {/* Rendering #1: a wishlist heart. */}
        <Toggle>
          {({ on, getTogglerProps }) => (
            <button
              {...getTogglerProps({
                className:
                  'flex items-center gap-1.5 rounded-full border border-slate-300 px-3 py-1.5 text-xs font-medium transition-colors dark:border-slate-700',
              })}
            >
              <Heart
                aria-hidden="true"
                className={`size-4 ${on ? 'fill-red-500 text-red-500' : 'text-slate-400'}`}
              />
              {on ? 'Saved' : 'Save'}
            </button>
          )}
        </Toggle>

        {/* Rendering #2: an iOS-style switch. */}
        <Toggle>
          {({ on, getTogglerProps }) => (
            <span className="flex items-center gap-2 text-xs text-slate-700 dark:text-slate-300">
              <button
                {...getTogglerProps({
                  'aria-label': 'Notify me when back in stock',
                  className: `relative h-6 w-11 rounded-full transition-colors ${
                    on ? 'bg-brand-600' : 'bg-slate-300 dark:bg-slate-700'
                  }`,
                })}
              >
                <span
                  aria-hidden="true"
                  className={`absolute top-0.5 size-5 rounded-full bg-white shadow transition-transform ${
                    on ? 'translate-x-5' : 'translate-x-0.5'
                  }`}
                />
              </button>
              <Bell aria-hidden="true" className="size-3.5" />
              Back-in-stock alert
            </span>
          )}
        </Toggle>

        {/* Rendering #3: not a button at all — just derived text. */}
        <Toggle defaultOn>
          {({ on, toggle }) => (
            <span className="text-xs text-slate-700 dark:text-slate-300">
              Gift wrap:{' '}
              <Badge variant={on ? 'success' : 'neutral'} size="sm">
                {on ? 'yes (+£3.50)' : 'no'}
              </Badge>{' '}
              <button
                type="button"
                onClick={toggle}
                className="underline underline-offset-2 hover:text-brand-600"
              >
                change
              </button>
            </span>
          )}
        </Toggle>
      </div>
    </DemoPanel>
  );
}

/* ------------------------------------------------------------------ */
/* 3. DataFetcher → and the pyramid it creates                         */
/* ------------------------------------------------------------------ */

/** Pretend network. Deterministic, and slow enough that you actually see the loading state. */
function searchProducts(query: string): Promise<DemoProduct[]> {
  return new Promise((resolve, reject) => {
    setTimeout(() => {
      if (query.toLowerCase() === 'fail') {
        reject(new Error('Search service unavailable (503)'));
        return;
      }
      resolve(
        SMALL_CATALOGUE.filter((product) =>
          product.title.toLowerCase().includes(query.toLowerCase()),
        ),
      );
    }, 600);
  });
}

function DataFetcherDemo() {
  const [query, setQuery] = useState('');

  const fetcher = useCallback(() => searchProducts(query), [query]);

  return (
    <DemoPanel
      title="DataFetcher — the useful one, and the pyramid it builds"
      footer='Type "fail" to see the error branch. Note how the consumer, not the component, decides what loading/empty/error look like.'
    >
      <label className="mb-3 flex items-center gap-2 rounded-lg border border-slate-300 px-2 dark:border-slate-700">
        <Search aria-hidden="true" className="size-4 shrink-0 text-slate-400" />
        <span className="sr-only">Search products</span>
        <input
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="Search the catalogue…"
          className="w-full bg-transparent py-2 text-sm text-slate-900 outline-none dark:text-slate-100"
        />
      </label>

      {/* Two render-prop components nested. Now imagine five. */}
      <Toggle>
        {({ on: compact, getTogglerProps }) => (
          <>
            <button
              {...getTogglerProps({
                className:
                  'mb-2 text-xs text-brand-600 underline underline-offset-2 dark:text-brand-400',
              })}
            >
              {compact ? 'Show prices' : 'Hide prices'}
            </button>

            <DataFetcher fetcher={fetcher} fetchKey={query}>
              {({ status, data, error, refetch }) => {
                if (status === 'loading') {
                  return (
                    <div className="flex items-center gap-2 py-6 text-sm text-slate-500">
                      <Spinner size="sm" /> Searching…
                    </div>
                  );
                }

                if (status === 'error') {
                  return (
                    <div role="alert" className="py-4 text-sm text-red-600 dark:text-red-400">
                      {error?.message}
                      <Button size="sm" variant="outline" className="ml-2" onClick={refetch}>
                        Retry
                      </Button>
                    </div>
                  );
                }

                if (!data || data.length === 0) {
                  return (
                    <p className="py-6 text-center text-sm text-slate-500">
                      No products match “{query}”.
                    </p>
                  );
                }

                return (
                  <ul className="space-y-1">
                    {data.map((product) => (
                      <li
                        key={product.id}
                        className="flex items-center justify-between rounded-lg bg-slate-50 px-3 py-1.5 text-sm dark:bg-slate-950/50"
                      >
                        <span className="text-slate-800 dark:text-slate-200">{product.title}</span>
                        {compact ? null : (
                          <span className="tabular-nums text-slate-600 dark:text-slate-400">
                            {formatPrice(product.price)}
                          </span>
                        )}
                      </li>
                    ))}
                  </ul>
                );
              }}
            </DataFetcher>
          </>
        )}
      </Toggle>
    </DemoPanel>
  );
}

/* ------------------------------------------------------------------ */

export function RenderPropsDemo() {
  return (
    <div className="space-y-8">
      <Takeaway title="Render props: why hooks won, and where render props still win">
        <p>
          <strong>Why hooks won:</strong> composing render props nests them, and nesting produces
          the <em>pyramid of doom</em> — five components deep before a single <code>&lt;div&gt;</code>{' '}
          appears, five real nodes in the tree, and “wrapper hell” in DevTools. Hooks compose{' '}
          <em>flatly</em>: <code>const a = useAuth(); const b = useCart();</code>
        </p>
        <p>
          <strong>Where they still win:</strong> when the consumer must control the rendering and
          the component must supply state <em>plus structure</em>. Headless components:{' '}
          <code>&lt;Controller render=&#123;…&#125;/&gt;</code>, virtualized lists (the library
          decides which rows exist, you decide what a row looks like),{' '}
          <code>&lt;AutoSizer&gt;</code> (a hook cannot render the measuring div for you), and
          any component that hands the consumer <em>per-item</em> data.
        </p>
        <p>
          The tell: <em>pure logic reuse → hook. Logic + structure → render prop.</em>
        </p>
      </Takeaway>

      <DemoSection title="Three render-prop components">
        <SplitView>
          <ZoomLensDemo />
          <ToggleDemo />
        </SplitView>
        <DataFetcherDemo />
      </DemoSection>
    </div>
  );
}

export default RenderPropsDemo;
