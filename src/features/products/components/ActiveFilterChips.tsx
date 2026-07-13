import { X } from 'lucide-react';
import type { ActiveFilter, FilterKey } from '../hooks/useProductFilters';

export interface ActiveFilterChipsProps {
  filters: readonly ActiveFilter[];
  onRemove: (key: FilterKey) => void;
  onClearAll: () => void;
}

/**
 * Individually-removable filter chips.
 *
 * The usability argument, since it is easy to dismiss this as decoration: filters applied
 * from a collapsed sidebar (or, on mobile, from a drawer that is now closed) are INVISIBLE.
 * The user sees three results, concludes the catalogue is empty, and leaves — never knowing
 * a rating floor they set four minutes ago is still on. The chips make the applied state
 * visible where the results are, and give a one-click undo for each one. "Clear all" alone
 * is not a substitute: it is all-or-nothing.
 */
export function ActiveFilterChips({
  filters,
  onRemove,
  onClearAll,
}: ActiveFilterChipsProps) {
  if (filters.length === 0) return null;

  return (
    <ul className="flex flex-wrap items-center gap-2" aria-label="Active filters">
      {filters.map((filter) => (
        <li key={filter.key}>
          <button
            type="button"
            onClick={() => onRemove(filter.key)}
            // The visible chip text is "4★ & up". On its own that is a meaningless
            // announcement for a button; the accessible name has to say what pressing it
            // DOES.
            aria-label={`Remove filter: ${filter.label}`}
            className="focus-visible:ring-brand-500 group inline-flex items-center gap-1.5 rounded-full border border-neutral-300 bg-white py-1 pr-1.5 pl-3 text-xs font-medium text-neutral-700 transition hover:border-neutral-400 hover:bg-neutral-50 focus-visible:ring-2 focus-visible:outline-none dark:border-neutral-700 dark:bg-neutral-900 dark:text-neutral-200 dark:hover:bg-neutral-800"
          >
            {filter.label}
            <X
              aria-hidden="true"
              className="h-3.5 w-3.5 text-neutral-400 group-hover:text-neutral-700 dark:group-hover:text-neutral-100"
            />
          </button>
        </li>
      ))}

      {filters.length > 1 && (
        <li>
          <button
            type="button"
            onClick={onClearAll}
            className="focus-visible:ring-brand-500 rounded px-2 py-1 text-xs font-medium text-neutral-500 underline-offset-2 hover:underline focus-visible:ring-2 focus-visible:outline-none dark:text-neutral-400"
          >
            Clear all
          </button>
        </li>
      )}
    </ul>
  );
}
