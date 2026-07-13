import { useEffect, useState } from 'react';
import { SlidersHorizontal } from 'lucide-react';
import { Button, Checkbox, Drawer, Input, Skeleton } from '@/components/ui';
import { useMediaQuery, useToggle } from '@/hooks';
import type { Category, ProductQuery } from '@/types/api';

export interface ProductFiltersProps {
  query: ProductQuery;
  categories: Category[] | undefined;
  isLoadingCategories: boolean;
  onCategoryChange: (slug: string | null) => void;
  onPriceChange: (min: number | null, max: number | null) => void;
  onMinRatingChange: (rating: number | null) => void;
  onInStockChange: (inStock: boolean) => void;
  onClearAll: () => void;
  hasActiveFilters: boolean;
}

const RATING_FLOORS = [4, 3, 2, 1] as const;

/**
 * Desktop: a sticky sidebar. Mobile: the same panel inside a `Drawer`.
 *
 * ONE panel component, TWO shells. The alternative — duplicating the filter markup into a
 * mobile variant, or rendering both and hiding one with `hidden md:block` — either doubles
 * the maintenance surface or doubles the DOM (and, worse, duplicates every input's `id`
 * and `name`, which breaks label association and radio grouping in ways that are miserable
 * to debug).
 *
 * `useMediaQuery` rather than a CSS breakpoint because the difference is STRUCTURAL, not
 * cosmetic: on mobile the panel has to be portalled into a focus-trapping, scroll-locking
 * dialog. CSS cannot do that. Where the difference is purely visual, CSS should always win
 * — a media query in JS costs a listener and a re-render, and it renders the wrong shell on
 * the server.
 */
export function ProductFilters(props: ProductFiltersProps) {
  const isDesktop = useMediaQuery('(min-width: 1024px)');
  const drawer = useToggle(false);

  if (isDesktop) {
    return (
      <aside
        aria-label="Product filters"
        className="sticky top-20 h-fit w-64 shrink-0 space-y-6"
      >
        <FilterPanel {...props} />
      </aside>
    );
  }

  return (
    <>
      <Button
        variant="outline"
        size="sm"
        onClick={drawer.setTrue}
        leftIcon={<SlidersHorizontal aria-hidden="true" className="h-4 w-4" />}
        // The badge-like suffix tells the user filters are active without making them open
        // the drawer to find out.
        aria-expanded={drawer.value}
      >
        Filters{props.hasActiveFilters ? ' •' : ''}
      </Button>

      <Drawer isOpen={drawer.value} onClose={drawer.setFalse} side="left" title="Filters">
        <div className="space-y-6 p-4">
          <FilterPanel {...props} />
          <Button variant="primary" fullWidth onClick={drawer.setFalse}>
            Show results
          </Button>
        </div>
      </Drawer>
    </>
  );
}

/* ------------------------------------------------------------------ */
/* Panel                                                               */
/* ------------------------------------------------------------------ */

function FilterPanel({
  query,
  categories,
  isLoadingCategories,
  onCategoryChange,
  onPriceChange,
  onMinRatingChange,
  onInStockChange,
  onClearAll,
  hasActiveFilters,
}: ProductFiltersProps) {
  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h2 className="text-sm font-semibold text-neutral-900 dark:text-neutral-100">
          Filters
        </h2>
        {hasActiveFilters && (
          <Button variant="ghost" size="sm" onClick={onClearAll}>
            Clear all
          </Button>
        )}
      </div>

      {/* Each group is a <fieldset> with a <legend>. This is not decoration: it is what
          makes a screen reader announce "Category, group" before the first checkbox, so the
          user knows what the eight checkboxes they just landed in are actually FOR. A <div>
          + <h3> looks identical and conveys none of that. */}
      <fieldset className="space-y-2 border-0 p-0">
        <legend className="mb-2 text-xs font-semibold tracking-wide text-neutral-500 uppercase">
          Category
        </legend>

        {isLoadingCategories ? (
          <div className="space-y-2">
            {Array.from({ length: 5 }, (_, i) => (
              <Skeleton key={i} className="h-5 w-full" />
            ))}
          </div>
        ) : (
          (categories ?? []).map((category) => (
            <Checkbox
              key={category.id}
              label={category.name}
              description={
                category.productCount != null ? `${category.productCount} items` : undefined
              }
              checked={query.category === category.slug}
              /*
               * These read as checkboxes but behave as a single-select, because the API
               * contract (`ProductQuery.category?: string`) permits exactly one category.
               * Checking a second one REPLACES the first; unchecking clears the filter.
               *
               * Being honest about this: radio buttons would signal the exclusivity more
               * truthfully, but they are also famously hard to un-select, and "show me
               * everything again" is the most common thing a user wants from this control.
               * The moment the backend accepts `category=a,b`, this becomes a genuine
               * multi-select and only the setter changes.
               */
              onChange={(e) =>
                onCategoryChange(e.target.checked ? category.slug : null)
              }
            />
          ))
        )}
      </fieldset>

      <PriceRangeFields
        min={query.minPrice ?? null}
        max={query.maxPrice ?? null}
        onCommit={onPriceChange}
      />

      <fieldset className="space-y-2 border-0 p-0">
        <legend className="mb-2 text-xs font-semibold tracking-wide text-neutral-500 uppercase">
          Customer rating
        </legend>
        {RATING_FLOORS.map((floor) => (
          <Checkbox
            key={floor}
            label={`${floor} stars & up`}
            checked={query.minRating === floor}
            onChange={(e) => onMinRatingChange(e.target.checked ? floor : null)}
          />
        ))}
      </fieldset>

      <fieldset className="border-0 p-0">
        <legend className="mb-2 text-xs font-semibold tracking-wide text-neutral-500 uppercase">
          Availability
        </legend>
        <Checkbox
          label="In stock only"
          description="Hide products we can’t ship today"
          checked={query.inStock === true}
          onChange={(e) => onInStockChange(e.target.checked)}
        />
      </fieldset>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Price range                                                         */
/* ------------------------------------------------------------------ */

interface PriceRangeFieldsProps {
  min: number | null;
  max: number | null;
  onCommit: (min: number | null, max: number | null) => void;
}

/**
 * The price inputs are the one control that must NOT write to the URL on every keystroke.
 *
 * Typing "1500" into a min-price field passes through 1, 15, 150 — three intermediate
 * filters that are all wrong, three history entries, three requests, and (worst) three grid
 * re-renders that flash "no results" at 1 before settling. So the fields hold local draft
 * state and commit on BLUR or ENTER — a submit boundary, not a debounce. A debounce would
 * still fire for a user who types slowly.
 *
 * (Contrast with the search box, which debounces: there, the intermediate values are cheap
 * and a partially-typed query still returns plausible results, so live feedback wins.)
 */
function PriceRangeFields({ min, max, onCommit }: PriceRangeFieldsProps) {
  const [draftMin, setDraftMin] = useState(min?.toString() ?? '');
  const [draftMax, setDraftMax] = useState(max?.toString() ?? '');

  // The draft is a CACHE of props, and it needs invalidating when the props change from
  // elsewhere (Back button, "clear all", a removed chip). This is the legitimate use of an
  // effect that people confuse with the derived-state anti-pattern: we are not COMPUTING a
  // value we already have, we are RESETTING user-editable draft state because its upstream
  // identity changed. (The `key` prop is the other, often cleaner, way to say this.)
  useEffect(() => {
    setDraftMin(min?.toString() ?? '');
    setDraftMax(max?.toString() ?? '');
  }, [min, max]);

  const commit = () => {
    const parsedMin = draftMin.trim() === '' ? null : Number(draftMin);
    const parsedMax = draftMax.trim() === '' ? null : Number(draftMax);

    const safeMin = parsedMin != null && Number.isFinite(parsedMin) ? parsedMin : null;
    const safeMax = parsedMax != null && Number.isFinite(parsedMax) ? parsedMax : null;

    // Swap an inverted range instead of returning zero results and letting the user work
    // out that they typed the numbers the wrong way round.
    if (safeMin != null && safeMax != null && safeMin > safeMax) {
      onCommit(safeMax, safeMin);
      return;
    }
    onCommit(safeMin, safeMax);
  };

  return (
    <fieldset className="border-0 p-0">
      <legend className="mb-2 text-xs font-semibold tracking-wide text-neutral-500 uppercase">
        Price
      </legend>
      <form
        className="flex items-end gap-2"
        onSubmit={(e) => {
          // A real <form> gives us Enter-to-submit for free on every field inside it —
          // rather than an onKeyDown handler duplicated on each input.
          e.preventDefault();
          commit();
        }}
      >
        <Input
          label="Min"
          type="number"
          inputMode="numeric"
          min={0}
          value={draftMin}
          onChange={(e) => setDraftMin(e.target.value)}
          onBlur={commit}
          placeholder="0"
        />
        <span aria-hidden="true" className="pb-2.5 text-neutral-400">
          –
        </span>
        <Input
          label="Max"
          type="number"
          inputMode="numeric"
          min={0}
          value={draftMax}
          onChange={(e) => setDraftMax(e.target.value)}
          onBlur={commit}
          placeholder="Any"
        />
        {/* Submits the form for keyboard users; the visual affordance is blur-to-commit. */}
        <button type="submit" className="sr-only">
          Apply price range
        </button>
      </form>
    </fieldset>
  );
}
