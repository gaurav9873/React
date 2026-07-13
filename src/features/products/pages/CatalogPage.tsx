import { Button, Pagination } from '@/components/ui';
import { cn } from '@/lib/cn';
import { DEFAULT_PAGE_SIZE } from '../api/productApi';
import { ActiveFilterChips } from '../components/ActiveFilterChips';
import { ProductFilters } from '../components/ProductFilters';
import { ProductGrid } from '../components/ProductGrid';
import { SearchBar } from '../components/SearchBar';
import { SortSelect } from '../components/SortSelect';
import { useAddToCart } from '../hooks/useAddToCart';
import { useCategories } from '../hooks/useCategories';
import { useProductFilters } from '../hooks/useProductFilters';
import { useProducts } from '../hooks/useProducts';

/**
 * The flagship catalogue page: search + filters + sort + grid + pagination, with ALL of its
 * state in the URL and none of it in `useState`.
 *
 * The page itself is deliberately thin. It wires four hooks together and renders; every
 * decision worth arguing about lives in the hook that owns it (`useProductFilters` owns the
 * URL, `useProducts` owns the cache, `useAddToCart` owns the write path). That is the split
 * that makes the page readable at a glance and the logic unit-testable without a DOM.
 */
export function CatalogPage() {
  const filters = useProductFilters();
  const { data, isPending, isFetching, isPlaceholderData, isError, error, refetch } =
    useProducts(filters.query);
  const categories = useCategories();
  const { addToCart, cartQuantities } = useAddToCart();

  const products = data?.items ?? [];
  const meta = data?.meta;

  /**
   * ============================================================================
   * THE TRANSITION — what `filters.isPending` actually buys us.
   * ============================================================================
   *
   * `useProductFilters` wraps every URL write in `startTransition`. The concrete problem it
   * solves: this grid renders up to 60 memoised cards. Typing a character sets state, which
   * (via the debounce) eventually changes the URL, which re-renders the grid. Do that
   * SYNCHRONOUSLY at default priority and React must finish the whole 60-card commit before
   * it can process the next keypress — on a mid-range phone that is a visible stutter and,
   * at speed, dropped characters.
   *
   * Marked as a transition, that render is INTERRUPTIBLE: a keystroke arriving mid-render
   * pre-empts it, the input updates immediately, and React re-schedules the grid from
   * scratch with the newest value. The input never blocks.
   *
   * BE PRECISE ABOUT WHAT IT DOES NOT DO. A transition is a RENDER-SCHEDULING primitive:
   *   - it does NOT make the HTTP request faster, or fewer;
   *   - it does NOT debounce anything (the debounce above is a separate mechanism doing a
   *     separate job — one limits how often we ASK, the other limits how urgently we PAINT);
   *   - it does NOT help at all if the bottleneck is the network. If the grid is slow
   *     because the API takes 800ms, `startTransition` changes nothing.
   * Its only lever is re-render priority. Reach for it when a large, non-urgent RE-RENDER is
   * competing with a small, urgent one.
   *
   * vs `useDeferredValue`: identical machinery, different handle.
   *   - `startTransition` wraps the SETTER. Use it when you own the update — as here.
   *   - `useDeferredValue` wraps the VALUE. Use it when the value comes in as a prop or from
   *     a hook you do not control, so there is no setter to wrap. It is the escape hatch,
   *     not the first choice, and it lags one render behind by design.
   *
   * We surface `isPending` as a subtle opacity — not a spinner. A spinner announces "your
   * data is gone, wait"; a 70%-opacity grid announces "this is a hair out of date and is
   * being refreshed", which is exactly what is true.
   */
  const isDimmed = isPlaceholderData || filters.isPending;

  const total = meta?.total ?? 0;
  const totalPages = meta?.totalPages ?? 0;
  const currentPage = meta?.page ?? filters.query.page ?? 1;

  return (
    <div className="mx-auto w-full max-w-[1600px] px-4 py-6 lg:px-8">
      <header className="mb-6">
        <h1 className="text-2xl font-bold text-neutral-900 dark:text-neutral-50">
          All products
        </h1>
      </header>

      <div className="mb-6 flex flex-col gap-3 lg:flex-row lg:items-end">
        <div className="flex-1">
          <SearchBar
            value={filters.qInput}
            onChange={filters.setQInput}
            // Busy = "the debounce has not settled" OR "a request is in flight". Both are
            // states in which the grid below does not yet reflect what the user typed, and
            // the honest signal for both is the same: a small spinner in the field.
            isBusy={filters.isSearchSettling || isFetching}
          />
        </div>

        <SortSelect value={filters.query.sort ?? 'newest'} onChange={filters.setSort} />
      </div>

      {/* ONE <ProductFilters>, rendered once. It decides internally (via useMediaQuery)
          whether it is a sticky sidebar or a drawer trigger — rendering it twice behind
          `hidden lg:block` / `lg:hidden` would duplicate every input id in the document. */}
      <div className="flex flex-col gap-6 lg:flex-row lg:gap-8">
        <ProductFilters
          query={filters.query}
          categories={categories.data}
          isLoadingCategories={categories.isPending}
          onCategoryChange={filters.setCategory}
          onPriceChange={filters.setPriceRange}
          onMinRatingChange={filters.setMinRating}
          onInStockChange={filters.setInStock}
          onClearAll={filters.clearAll}
          hasActiveFilters={filters.hasActiveFilters}
        />

        <main className="min-w-0 flex-1">
          <div className="mb-4 flex flex-col gap-3">
            <ActiveFilterChips
              filters={filters.activeFilters}
              onRemove={filters.removeFilter}
              onClearAll={filters.clearAll}
            />

            {/*
              THE LIVE REGION. A sighted user sees the grid shrink from 60 cards to 3 and
              instantly understands the filter worked. A screen-reader user gets NOTHING —
              the DOM changed silently below their cursor. `role="status"` (an implicit
              aria-live="polite") makes the assistive tech announce the new count once the
              user pauses, without interrupting them mid-word the way `aria-live="assertive"`
              would.

              It is rendered unconditionally, even while loading, and only its TEXT changes.
              That matters: a live region has to exist in the DOM *before* its content
              changes for the change to be announced. Mounting it at the same moment you
              populate it is the number-one reason live regions "don't work".
            */}
            <p
              role="status"
              aria-live="polite"
              className={cn(
                'text-sm text-neutral-600 transition-opacity dark:text-neutral-400',
                isDimmed && 'opacity-60',
              )}
            >
              {isPending
                ? 'Loading products…'
                : isError
                  ? 'Could not load products.'
                  : total === 0
                    ? 'No products found.'
                    : `${total} ${total === 1 ? 'product' : 'products'} found${
                        totalPages > 1 ? `, page ${currentPage} of ${totalPages}` : ''
                      }`}
            </p>
          </div>

          <ProductGrid
            products={products}
            // `isPending` (no data at all yet) — NOT `isFetching`, which is also true for
            // every background refetch. Keying the skeletons off `isFetching` would blow the
            // grid away and re-skeleton it every time the window regains focus.
            isLoading={isPending}
            isError={isError}
            error={error}
            onRetry={() => void refetch()}
            onAddToCart={addToCart}
            cartQuantities={cartQuantities}
            isStale={isDimmed}
            skeletonCount={filters.query.pageSize ?? DEFAULT_PAGE_SIZE}
            emptyAction={
              filters.hasActiveFilters ? (
                <Button variant="outline" onClick={filters.clearAll}>
                  Clear all filters
                </Button>
              ) : undefined
            }
          />

          {totalPages > 1 && (
            <nav aria-label="Catalogue pages" className="mt-8 flex justify-center">
              <Pagination
                page={currentPage}
                totalPages={totalPages}
                onPageChange={(page) => {
                  filters.setPage(page);
                  // Paging without this leaves the user at the bottom of the viewport
                  // looking at page 3's footer, convinced nothing happened. `smooth` rather
                  // than an instant jump so the change of context is legible.
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                }}
              />
            </nav>
          )}
        </main>
      </div>
    </div>
  );
}
