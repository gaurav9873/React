import { Select } from '@/components/ui';
import type { ProductSort } from '@/types/api';

/**
 * The union is the contract; this array is the ONLY place it is turned into UI.
 *
 * Typing it as `{ value: ProductSort; label: string }[]` means adding a member to
 * `ProductSort` without adding an option here is not caught... so we go one better and use
 * a `Record<ProductSort, string>`: a new sort option in `src/types/api.ts` now fails to
 * compile until it has a label. The type system enforces the exhaustiveness instead of a
 * code reviewer having to notice.
 */
const SORT_LABELS: Record<ProductSort, string> = {
  newest: 'Newest first',
  price_asc: 'Price: low to high',
  price_desc: 'Price: high to low',
  rating_desc: 'Highest rated',
  title_asc: 'Name: A–Z',
};

const SORT_OPTIONS = (Object.keys(SORT_LABELS) as ProductSort[]).map((value) => ({
  value,
  label: SORT_LABELS[value],
}));

export interface SortSelectProps {
  value: ProductSort;
  onChange: (sort: ProductSort) => void;
}

export function SortSelect({ value, onChange }: SortSelectProps) {
  return (
    <Select
      label="Sort by"
      value={value}
      options={SORT_OPTIONS}
      // A native <select> hands us `string`. The cast is the boundary between the DOM's
      // stringly-typed world and ours — and it is SAFE precisely because the option list is
      // generated from the union above, so no other value can ever come out of it.
      onChange={(e) => onChange(e.target.value as ProductSort)}
    />
  );
}
