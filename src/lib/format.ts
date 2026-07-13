/**
 * Intl formatters are surprisingly expensive to construct (they load locale data), and
 * building one inside a render means building one per product card per render. Cached
 * module-level instances turn that into a single construction for the app's lifetime —
 * a real, measurable win on a 60-card grid.
 */
const currencyFormatter = new Intl.NumberFormat('en-US', {
  style: 'currency',
  currency: 'USD',
});

const dateFormatter = new Intl.DateTimeFormat('en-US', {
  day: 'numeric',
  month: 'short',
  year: 'numeric',
});

const relativeFormatter = new Intl.RelativeTimeFormat('en', { numeric: 'auto' });

export const formatCurrency = (value: number) => currencyFormatter.format(value);

export const formatDate = (iso: string) => dateFormatter.format(new Date(iso));

/** "3 days ago" — used on reviews and orders. */
export function formatRelative(iso: string) {
  const diffMs = new Date(iso).getTime() - Date.now();
  const divisions: Array<[Intl.RelativeTimeFormatUnit, number]> = [
    ['second', 1000],
    ['minute', 60_000],
    ['hour', 3_600_000],
    ['day', 86_400_000],
    ['month', 2_592_000_000],
    ['year', 31_536_000_000],
  ];

  let chosen: [Intl.RelativeTimeFormatUnit, number] = divisions[0]!;
  for (const division of divisions) {
    if (Math.abs(diffMs) >= division[1]) chosen = division;
  }
  return relativeFormatter.format(Math.round(diffMs / chosen[1]), chosen[0]);
}

export const formatDiscount = (price: number, compareAt: number | null) =>
  compareAt && compareAt > price ? Math.round(((compareAt - price) / compareAt) * 100) : 0;
