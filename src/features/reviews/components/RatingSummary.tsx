import { useMemo } from 'react';
import { Rating } from '@/components/ui';
import type { Review } from '@/types/api';

export interface RatingSummaryProps {
  /** The product's denormalised average — the authoritative number. */
  average: number;
  /** The product's denormalised total review count — also authoritative. */
  count: number;
  /**
   * The reviews we actually hold. The histogram is computed from THESE, which is a sample,
   * not the population — see the note below. Pass a server-computed distribution here
   * instead the day the API grows one.
   */
  sample: readonly Review[];
}

const STARS = [5, 4, 3, 2, 1] as const;

/**
 * The star-distribution histogram.
 *
 * AN HONEST CAVEAT, stated in the UI and not buried here: this API paginates reviews and
 * has no aggregate endpoint, so the histogram is built from the page of reviews currently
 * in hand. On a product with 200 reviews and a page size of 5, that is a sample of 5 — and
 * a 5-review sample of a 200-review distribution is not a distribution, it is noise.
 *
 * The correct fix is a `GET /products/:id/reviews/summary` returning
 * `{ avg, count, buckets: { 1: n, ..., 5: n } }` computed by the database in one grouped
 * query — cheap for the server, exact for the client, and one round-trip. Faking it from a
 * sample and presenting it as fact is the kind of thing that quietly ships and is never
 * questioned, so the component labels what it is doing instead. The `average` and `count`
 * shown at the top are the real, denormalised, server-computed values.
 */
export function RatingSummary({ average, count, sample }: RatingSummaryProps) {
  // Derived during render, memoised only because the O(n) pass is pointless on re-renders
  // that did not change the sample. Not state, not an effect.
  const buckets = useMemo(() => {
    const counts: Record<number, number> = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 };
    for (const review of sample) {
      const star = Math.round(review.rating);
      if (star >= 1 && star <= 5) counts[star] = (counts[star] ?? 0) + 1;
    }
    return counts;
  }, [sample]);

  const sampleSize = sample.length;
  const isSampled = sampleSize > 0 && sampleSize < count;

  if (count === 0) {
    return (
      <p className="text-sm text-neutral-500 dark:text-neutral-400">
        No ratings yet.
      </p>
    );
  }

  return (
    <section aria-label="Rating breakdown" className="space-y-4">
      <div className="flex items-center gap-4">
        <p className="text-4xl font-bold tabular-nums text-neutral-900 dark:text-neutral-50">
          {average.toFixed(1)}
        </p>
        <div>
          <Rating value={average} />
          <p className="mt-1 text-sm text-neutral-500 dark:text-neutral-400">
            {count} {count === 1 ? 'review' : 'reviews'}
          </p>
        </div>
      </div>

      <ul className="space-y-1.5">
        {STARS.map((star) => {
          const n = buckets[star] ?? 0;
          const pct = sampleSize === 0 ? 0 : Math.round((n / sampleSize) * 100);

          return (
            <li key={star} className="flex items-center gap-2 text-xs">
              <span className="w-12 shrink-0 text-neutral-600 dark:text-neutral-400">
                {star} star
              </span>

              {/*
                A native <progress> would be the semantically perfect element here, but it is
                notoriously hard to style consistently across browsers. So: a styled div with
                explicit ARIA. The aria-* attributes are not optional garnish — without them
                this bar is an empty <div> to a screen reader and the entire histogram is
                invisible to non-sighted users.
              */}
              <div
                role="meter"
                aria-valuenow={pct}
                aria-valuemin={0}
                aria-valuemax={100}
                aria-label={`${star} star: ${pct}% of the ${sampleSize} reviews shown`}
                className="h-2 flex-1 overflow-hidden rounded-full bg-neutral-200 dark:bg-neutral-800"
              >
                <div
                  className="h-full rounded-full bg-amber-400 transition-[width] duration-300"
                  style={{ width: `${pct}%` }}
                />
              </div>

              <span className="w-8 shrink-0 text-right tabular-nums text-neutral-500">
                {n}
              </span>
            </li>
          );
        })}
      </ul>

      {isSampled && (
        <p className="text-xs text-neutral-400 dark:text-neutral-500">
          Breakdown based on the {sampleSize} reviews shown on this page.
        </p>
      )}
    </section>
  );
}
