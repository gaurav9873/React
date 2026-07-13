/**
 * The Suspense fallback for a lazily-loaded route.
 *
 * Deliberately a skeleton, not a centred spinner. A spinner tells the user "something is
 * happening"; a skeleton tells them "content is arriving, and it will look like THIS" —
 * which measurably reduces *perceived* latency even when the actual latency is identical.
 * It also reserves the layout, so the real content does not shove the page around when
 * it lands (Cumulative Layout Shift, a Core Web Vital).
 *
 * `aria-hidden` on the shapes, with a single `role="status"` live region carrying the
 * announcement: a screen-reader user needs to hear "Loading page", not to be read a
 * dozen meaningless empty boxes.
 */
export function PageSkeleton() {
  return (
    <div className="mx-auto w-full max-w-7xl px-4 py-10">
      <span role="status" className="sr-only">
        Loading page…
      </span>

      <div aria-hidden className="animate-pulse space-y-6">
        <div className="h-8 w-1/3 rounded-lg bg-slate-200 dark:bg-slate-800" />
        <div className="h-4 w-1/2 rounded bg-slate-200 dark:bg-slate-800" />
        <div className="grid grid-cols-1 gap-6 pt-4 sm:grid-cols-2 lg:grid-cols-4">
          {Array.from({ length: 8 }, (_, i) => (
            <div key={i} className="space-y-3">
              <div className="aspect-square rounded-xl bg-slate-200 dark:bg-slate-800" />
              <div className="h-4 w-3/4 rounded bg-slate-200 dark:bg-slate-800" />
              <div className="h-4 w-1/3 rounded bg-slate-200 dark:bg-slate-800" />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
