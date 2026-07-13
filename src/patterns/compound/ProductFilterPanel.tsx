import {
  createContext,
  useCallback,
  useContext,
  useId,
  useMemo,
  type ReactNode,
} from 'react';
import { RotateCcw, Search, SlidersHorizontal } from 'lucide-react';
import { cn } from '@/lib/cn';
import { CATEGORY_OPTIONS } from '../_shared/demoData';

/**
 * ============================================================================
 *  COMPOUND COMPONENTS — WHEN TO USE / WHEN NOT TO
 * ============================================================================
 *
 * THE PROBLEM IT SOLVES — the 15-prop God component. Left alone, a filter panel grows like this:
 *
 *   <ProductFilterPanel
 *     query={q} onQueryChange={setQ} searchPlaceholder="…" showSearch
 *     categories={cats} selectedCategory={c} onCategoryChange={setC} categoryLabel="Category"
 *     showCategory hideResetWhenPristine resetLabel="Clear" onReset={reset}
 *     minPrice={min} maxPrice={max} onPriceChange={setPrice} showPrice
 *     inStockOnly={s} onInStockChange={setS} layout="horizontal" collapsible …
 *   />
 *
 * Every new requirement adds a prop, and — the fatal part — every LAYOUT requirement adds a
 * prop too (`layout="horizontal"`, `searchPosition="top"`, `renderFooter`). The component ends
 * up owning decisions it has no business owning, and the props table becomes a maze of
 * `showX`/`hideY` flags that interact in ways nobody has tested.
 *
 * THE COMPOUND API instead:
 *
 *     <Filters value={filters} onChange={setFilters}>
 *       <div className="flex gap-2">     ← the CONSUMER writes the layout. Any layout.
 *         <Filters.Search className="flex-1" />
 *         <Filters.Category />
 *       </div>
 *       <Filters.ResultCount total={products.length} />
 *       <Filters.Reset />                ← want it at the top? Move the line. No new prop.
 *     </Filters>
 *
 * The parts share state IMPLICITLY, through context — the consumer never wires `value`/`onChange`
 * between them, and cannot get it wrong. `<select>` and `<option>` are the pattern in the HTML
 * standard itself; `<Tabs>/<Tab>/<TabPanel>` and Radix's entire API are the React version.
 *
 * ✅ USE IT WHEN: the parts are meaningless alone, they must share state, and consumers need
 *    layout freedom. Filter panels, tabs, accordions, menus, dialogs, selects.
 *
 * ❌ DON'T USE IT WHEN:
 *    - The parts share no state. `Card` + `Card.Header` in this app's UI kit is namespacing for
 *      readability, not a compound component — and correctly does NOT use context, because
 *      there is nothing to share. Adding context there would be ceremony with no payoff.
 *    - You have exactly two props and no layout variation. `<Input label error />` is fine. Not
 *      every component needs an API.
 *    - The consumer would have to memorise a required ORDER or nesting depth. Compound
 *      components are flexible, and flexibility is exactly how consumers assemble broken UIs.
 *      Guard rails (the `useFilters` throw below) are mandatory, not optional.
 */

export interface FilterState {
  query: string;
  category: string;
  inStockOnly: boolean;
}

export const EMPTY_FILTERS: FilterState = { query: '', category: 'All', inStockOnly: false };

interface FiltersContextValue {
  filters: FilterState;
  setFilter: <K extends keyof FilterState>(key: K, value: FilterState[K]) => void;
  reset: () => void;
  isPristine: boolean;
  /** One id per panel instance, so two panels on one page do not collide on <label for>. */
  idPrefix: string;
}

/**
 * `undefined` as the default value — never a stub object.
 *
 * That is what lets `useFilters()` THROW when a part is rendered outside its parent. A default
 * of `{}` would instead silently hand back a no-op panel, and the consumer would spend an
 * afternoon wondering why typing in the search box does nothing. Fail loudly at the point of
 * the mistake.
 */
const FiltersContext = createContext<FiltersContextValue | undefined>(undefined);
FiltersContext.displayName = 'FiltersContext';

function useFilters(part: string): FiltersContextValue {
  const context = useContext(FiltersContext);
  if (context === undefined) {
    throw new Error(
      `<Filters.${part}> must be rendered inside <Filters>. It reads the shared filter state ` +
        `from context, and there is no context here.`,
    );
  }
  return context;
}

/* ------------------------------------------------------------------ */
/* Root                                                                */
/* ------------------------------------------------------------------ */

export interface FiltersProps {
  value: FilterState;
  onChange: (next: FilterState) => void;
  children: ReactNode;
  className?: string;
}

function FiltersRoot({ value, onChange, children, className }: FiltersProps) {
  const idPrefix = useId();

  const setFilter = useCallback<FiltersContextValue['setFilter']>(
    (key, next) => onChange({ ...value, [key]: next }),
    [onChange, value],
  );

  const reset = useCallback(() => onChange(EMPTY_FILTERS), [onChange]);

  const isPristine =
    value.query === EMPTY_FILTERS.query &&
    value.category === EMPTY_FILTERS.category &&
    value.inStockOnly === EMPTY_FILTERS.inStockOnly;

  /**
   * `useMemo` on the context value — and this one is not optional.
   *
   * The value is an object literal. Without the memo it is a new reference on EVERY render of
   * this provider, so every consumer of the context re-renders even when nothing they read has
   * changed — and no amount of `React.memo` on the children can save them, because context
   * consumers bypass the memo bail-out entirely. See `patterns/performance/ContextSplitDemo`,
   * which demonstrates exactly this and its two fixes.
   */
  const contextValue = useMemo<FiltersContextValue>(
    () => ({ filters: value, setFilter, reset, isPristine, idPrefix }),
    [value, setFilter, reset, isPristine, idPrefix],
  );

  return (
    <FiltersContext.Provider value={contextValue}>
      {/*
        `role="search"` gives assistive tech a landmark to jump straight to — the same reason
        <nav> and <main> exist. `aria-label` distinguishes it if there are two on the page.
      */}
      <section
        role="search"
        aria-label="Product filters"
        className={cn(
          'rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900',
          className,
        )}
      >
        {children}
      </section>
    </FiltersContext.Provider>
  );
}

/* ------------------------------------------------------------------ */
/* Parts                                                               */
/* ------------------------------------------------------------------ */

function FiltersSearch({ className, placeholder = 'Search products…' }: {
  className?: string;
  placeholder?: string;
}) {
  const { filters, setFilter, idPrefix } = useFilters('Search');
  const id = `${idPrefix}-query`;

  return (
    <div className={className}>
      <label htmlFor={id} className="sr-only">
        Search products
      </label>
      <div className="flex items-center gap-2 rounded-lg border border-slate-300 px-2.5 focus-within:ring-2 focus-within:ring-brand-500 dark:border-slate-700">
        <Search aria-hidden="true" className="size-4 shrink-0 text-slate-400" />
        <input
          id={id}
          type="search"
          value={filters.query}
          onChange={(event) => setFilter('query', event.target.value)}
          placeholder={placeholder}
          className="w-full bg-transparent py-2 text-sm text-slate-900 outline-none placeholder:text-slate-400 dark:text-slate-100"
        />
      </div>
    </div>
  );
}

function FiltersCategory({ className }: { className?: string }) {
  const { filters, setFilter, idPrefix } = useFilters('Category');
  const id = `${idPrefix}-category`;

  return (
    <div className={className}>
      <label
        htmlFor={id}
        className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-400"
      >
        Category
      </label>
      <select
        id={id}
        value={filters.category}
        onChange={(event) => setFilter('category', event.target.value)}
        className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
      >
        {CATEGORY_OPTIONS.map((option) => (
          <option key={option} value={option}>
            {option}
          </option>
        ))}
      </select>
    </div>
  );
}

function FiltersInStock({ className }: { className?: string }) {
  const { filters, setFilter, idPrefix } = useFilters('InStock');
  const id = `${idPrefix}-stock`;

  return (
    <label
      htmlFor={id}
      className={cn('flex cursor-pointer items-center gap-2 text-sm text-slate-700 dark:text-slate-300', className)}
    >
      <input
        id={id}
        type="checkbox"
        checked={filters.inStockOnly}
        onChange={(event) => setFilter('inStockOnly', event.target.checked)}
        className="size-4 rounded border-slate-300 text-brand-600 dark:border-slate-700"
      />
      In stock only
    </label>
  );
}

function FiltersReset({ className }: { className?: string }) {
  const { reset, isPristine } = useFilters('Reset');

  return (
    <button
      type="button"
      onClick={reset}
      disabled={isPristine}
      className={cn(
        'inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium transition-colors',
        'text-slate-600 hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-40',
        'dark:text-slate-400 dark:hover:bg-slate-800',
        className,
      )}
    >
      <RotateCcw aria-hidden="true" className="size-3.5" />
      Reset filters
    </button>
  );
}

function FiltersResultCount({ total, className }: { total: number; className?: string }) {
  const { isPristine } = useFilters('ResultCount');

  return (
    // aria-live: the result count changes as you type, and a sighted user sees it. A screen
    // reader user gets nothing unless we announce it.
    <p
      aria-live="polite"
      className={cn('text-xs text-slate-500 dark:text-slate-400', className)}
    >
      <span className="font-semibold tabular-nums text-slate-900 dark:text-slate-100">{total}</span>{' '}
      {total === 1 ? 'product' : 'products'}
      {isPristine ? '' : ' matching your filters'}
    </p>
  );
}

function FiltersTitle({ children = 'Refine' }: { children?: ReactNode }) {
  return (
    <h3 className="flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-slate-100">
      <SlidersHorizontal aria-hidden="true" className="size-4" />
      {children}
    </h3>
  );
}

/**
 * `Object.assign` (the dot-notation namespace) rather than exporting six loose components.
 *
 * It is not just aesthetic: `<Filters.Search />` DOCUMENTS the relationship at the call site.
 * A reader who has never seen this component knows instantly that Search belongs to Filters and
 * will not work outside it. Auto-import also stops offering you a `Search` from three other
 * modules.
 *
 * (Trade-off, and it is a real one: dot-notation components do not tree-shake individually —
 * importing `Filters` pulls in every part. For a design system where a consumer might want only
 * the search box, plain named exports are the better call. Here every part is used together, so
 * the readability wins.)
 */
export const Filters = Object.assign(FiltersRoot, {
  Title: FiltersTitle,
  Search: FiltersSearch,
  Category: FiltersCategory,
  InStock: FiltersInStock,
  Reset: FiltersReset,
  ResultCount: FiltersResultCount,
});
