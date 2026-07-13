import { useMemo, useState } from 'react';
import { Badge } from '@/components/ui';
import { DemoPanel, DemoSection, SplitView, Takeaway } from '../_shared/DemoShell';
import { SMALL_CATALOGUE, formatPrice } from '../_shared/demoData';
import { EMPTY_FILTERS, Filters, type FilterState } from './ProductFilterPanel';

function useFilteredProducts(filters: FilterState) {
  return useMemo(
    () =>
      SMALL_CATALOGUE.filter((product) => {
        if (filters.category !== 'All' && product.category !== filters.category) return false;
        if (filters.inStockOnly && product.stock === 0) return false;
        if (
          filters.query &&
          !product.title.toLowerCase().includes(filters.query.toLowerCase())
        ) {
          return false;
        }
        return true;
      }),
    [filters],
  );
}

function ProductResults({ filters }: { filters: FilterState }) {
  const products = useFilteredProducts(filters);

  if (products.length === 0) {
    return (
      <p className="rounded-lg border border-dashed border-slate-300 py-6 text-center text-sm text-slate-500 dark:border-slate-700">
        No products match those filters.
      </p>
    );
  }

  return (
    <ul className="space-y-1">
      {products.map((product) => (
        <li
          key={product.id}
          className="flex items-center justify-between gap-2 rounded-lg bg-slate-50 px-3 py-1.5 text-sm dark:bg-slate-950/50"
        >
          <span className="truncate text-slate-800 dark:text-slate-200">{product.title}</span>
          <span className="flex shrink-0 items-center gap-2">
            <Badge size="sm" variant={product.stock === 0 ? 'danger' : 'neutral'}>
              {product.stock === 0 ? 'Out of stock' : product.category}
            </Badge>
            <span className="tabular-nums text-slate-600 dark:text-slate-400">
              {formatPrice(product.price)}
            </span>
          </span>
        </li>
      ))}
    </ul>
  );
}

export function CompoundDemo() {
  // TWO panels, ONE component, ZERO layout props. Both instances below use exactly the same
  // <Filters> component; the only difference is how the consumer arranged the parts.
  const [sidebarFilters, setSidebarFilters] = useState<FilterState>(EMPTY_FILTERS);
  const [toolbarFilters, setToolbarFilters] = useState<FilterState>(EMPTY_FILTERS);

  const sidebarResults = useFilteredProducts(sidebarFilters);
  const toolbarResults = useFilteredProducts(toolbarFilters);

  return (
    <div className="space-y-8">
      <Takeaway title="What the compound API buys you">
        <p>
          The two panels below are the <em>same component</em>. One is a stacked sidebar, one is a
          horizontal toolbar with the reset button on the left. No{' '}
          <code>layout=&quot;horizontal&quot;</code> prop, no <code>renderFooter</code>, no{' '}
          <code>showSearch</code> — the consumer just wrote different JSX.
        </p>
        <p>
          The parts share state <strong>implicitly, through context</strong>. Nobody threads{' '}
          <code>value</code> and <code>onChange</code> between <code>Filters.Search</code> and{' '}
          <code>Filters.Reset</code>, so nobody can get it wrong.
        </p>
      </Takeaway>

      <DemoSection
        title="Same component, two completely different layouts"
        description="Layout freedom is the payoff. The alternative is a God component with a prop for every arrangement anyone ever asks for."
      >
        <SplitView>
          <DemoPanel title="As a sidebar" footer="Parts stacked vertically.">
            <Filters value={sidebarFilters} onChange={setSidebarFilters}>
              <div className="space-y-3">
                <Filters.Title />
                <Filters.Search />
                <Filters.Category />
                <Filters.InStock />
                <div className="flex items-center justify-between border-t border-slate-200 pt-3 dark:border-slate-800">
                  <Filters.ResultCount total={sidebarResults.length} />
                  <Filters.Reset />
                </div>
              </div>
            </Filters>

            <div className="mt-3">
              <ProductResults filters={sidebarFilters} />
            </div>
          </DemoPanel>

          <DemoPanel title="As a toolbar" footer="Same parts, reordered and laid out inline.">
            <Filters value={toolbarFilters} onChange={setToolbarFilters}>
              <div className="flex flex-wrap items-end gap-3">
                <Filters.Reset />
                <Filters.Search className="min-w-40 flex-1" />
                <Filters.Category className="w-36" />
                <Filters.InStock className="pb-2" />
              </div>
              <Filters.ResultCount total={toolbarResults.length} className="mt-2" />
            </Filters>

            <div className="mt-3">
              <ProductResults filters={toolbarFilters} />
            </div>
          </DemoPanel>
        </SplitView>
      </DemoSection>

      <Takeaway variant="warning" title="Where compound components bite">
        <p>
          <strong>Guard rails are mandatory.</strong> Render <code>&lt;Filters.Search /&gt;</code>{' '}
          outside <code>&lt;Filters&gt;</code> and it throws a real message. If the context default
          were a stub object instead of <code>undefined</code>, it would silently render a search
          box that does nothing — and that is an afternoon of somebody&apos;s life.
        </p>
        <p>
          <strong>Not everything needs this.</strong> <code>Card</code> +{' '}
          <code>Card.Header</code> in the UI kit is namespacing, not a compound component: the
          parts share no state, so it uses no context. Adding one would be ceremony with no payoff.
        </p>
        <p>
          <strong>Watch the context value.</strong> It is an object literal, so it must be{' '}
          <code>useMemo</code>-d — otherwise every consumer re-renders on every provider render,
          and <code>React.memo</code> on the children cannot save them.
        </p>
      </Takeaway>
    </div>
  );
}

export default CompoundDemo;
