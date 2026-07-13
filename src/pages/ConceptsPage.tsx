import { Suspense, useMemo, useState, useDeferredValue } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import { Search, FlaskConical } from 'lucide-react';
import { PATTERN_REGISTRY, type PatternEntry } from '@/patterns/registry';
import { Spinner, Badge, EmptyState } from '@/components/ui';
import { cn } from '@/lib/cn';

/**
 * The Concepts Lab shell: a searchable index of every pattern demo, with the selected
 * one rendered live.
 *
 * Note what this page does NOT do: it does not keep a `filteredPatterns` array in state
 * and sync it with a `useEffect` on every keystroke. That would be derived state stored
 * in state — an extra render, a frame where the two disagree, and a whole class of bugs.
 * The filtered list is simply COMPUTED during render from `query`, memoized so the work
 * is skipped when an unrelated re-render happens. "Can this be computed from existing
 * state or props? Then it is not state" is one of the most valuable rules in React, and
 * one of the most commonly failed interview questions.
 */
export function ConceptsPage() {
  const { patternId } = useParams<{ patternId: string }>();
  const navigate = useNavigate();
  const [query, setQuery] = useState('');

  /**
   * The list is small, so the filter is cheap and the deferred value here is a teaching
   * device more than a necessity. It keeps the INPUT perfectly responsive by letting
   * React render the (possibly stale) list at a lower priority — the input reflects your
   * keystroke immediately, and the list catches up. Unlike a debounce, nothing is
   * delayed by a fixed timer: React simply lets the urgent update win the race.
   */
  const deferredQuery = useDeferredValue(query);
  const isStale = query !== deferredQuery;

  const grouped = useMemo(() => {
    const needle = deferredQuery.trim().toLowerCase();

    const matches = PATTERN_REGISTRY.filter(
      (entry) =>
        !needle ||
        entry.title.toLowerCase().includes(needle) ||
        entry.description.toLowerCase().includes(needle) ||
        entry.category.toLowerCase().includes(needle),
    );

    return matches.reduce<Record<string, PatternEntry[]>>((acc, entry) => {
      (acc[entry.category] ??= []).push(entry);
      return acc;
    }, {});
  }, [deferredQuery]);

  const active = PATTERN_REGISTRY.find((entry) => entry.id === patternId);
  const matchCount = Object.values(grouped).reduce((n, list) => n + list.length, 0);

  return (
    <div className="mx-auto max-w-7xl px-4 py-10">
      <header className="mb-8">
        <span className="inline-flex items-center gap-2 rounded-full bg-brand-50 px-3 py-1 text-sm font-medium text-brand-700 dark:bg-brand-900/40 dark:text-brand-300">
          <FlaskConical className="size-3.5" aria-hidden />
          Concepts Lab
        </span>
        <h1 className="mt-4 text-3xl font-bold tracking-tight">
          Every pattern, running for real
        </h1>
        <p className="mt-2 max-w-2xl text-slate-600 dark:text-slate-400">
          Each demo is a working, e-commerce-flavoured implementation — with live render
          counts and timings where the point is performance. Read the source alongside it;
          the comments explain the trade-offs, not the syntax.
        </p>
      </header>

      <div className="grid gap-8 lg:grid-cols-[280px_1fr]">
        <aside>
          <div className="sticky top-24 space-y-4">
            <div className="relative">
              <Search
                className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-slate-400"
                aria-hidden
              />
              <input
                type="search"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="Search patterns…"
                aria-label="Search patterns"
                className="w-full rounded-lg border border-slate-300 bg-white py-2 pl-9 pr-3 text-sm outline-none transition focus:border-brand-500 dark:border-slate-700 dark:bg-slate-900"
              />
            </div>

            {/* A live region, so a screen-reader user hears the result count change as
                they type — the visual count is useless to them otherwise. */}
            <p role="status" className="sr-only">
              {matchCount} patterns match
            </p>

            <nav
              aria-label="Pattern index"
              className={cn(
                'max-h-[65vh] space-y-5 overflow-y-auto pr-2 transition-opacity',
                isStale && 'opacity-60',
              )}
            >
              {Object.entries(grouped).map(([category, entries]) => (
                <div key={category}>
                  <h2 className="mb-2 text-xs font-semibold uppercase tracking-wider text-slate-400">
                    {category}
                  </h2>
                  <ul className="space-y-0.5">
                    {entries.map((entry) => (
                      <li key={entry.id}>
                        <Link
                          to={`/concepts/${entry.id}`}
                          aria-current={entry.id === patternId ? 'page' : undefined}
                          className={cn(
                            'block rounded-lg px-3 py-2 text-sm transition',
                            entry.id === patternId
                              ? 'bg-brand-600 font-medium text-white'
                              : 'text-slate-600 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800',
                          )}
                        >
                          {entry.title}
                        </Link>
                      </li>
                    ))}
                  </ul>
                </div>
              ))}

              {matchCount === 0 && (
                <p className="px-3 py-8 text-center text-sm text-slate-500">
                  No pattern matches “{deferredQuery}”.
                </p>
              )}
            </nav>
          </div>
        </aside>

        <section className="min-w-0">
          {active ? (
            <article className="rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
              <div className="mb-6 border-b border-slate-100 pb-5 dark:border-slate-800">
                <Badge variant="brand">{active.category}</Badge>
                <h2 className="mt-3 text-2xl font-semibold tracking-tight">
                  {active.title}
                </h2>
                <p className="mt-2 text-slate-600 dark:text-slate-400">
                  {active.description}
                </p>
              </div>

              {/**
               * Each demo is a `lazy()` import, so the Concepts Lab does not ship 30
               * demos' worth of JavaScript to a user who opens one of them. A Suspense
               * boundary HERE — not around the whole page — means the sidebar and header
               * stay put while a demo loads.
               *
               * The `key` is essential: without it, navigating from demo A to demo B
               * would reuse the same component slot, and React would preserve the old
               * demo's state (render counts, toggles) in the new one. Keying on the id
               * forces a clean remount, so every demo starts from a known state.
               */}
              <Suspense
                key={active.id}
                fallback={
                  <div className="flex justify-center py-16">
                    <Spinner size="lg" />
                  </div>
                }
              >
                <active.Component />
              </Suspense>
            </article>
          ) : (
            <EmptyState
              icon={<FlaskConical className="size-8" aria-hidden />}
              title="Pick a pattern"
              description="Choose any concept from the index to run its live demo. Start with the Performance Lab — it renders the render counts that prove what memoization actually does."
              action={
                <button
                  type="button"
                  onClick={() => navigate(`/concepts/${PATTERN_REGISTRY[0]?.id ?? ''}`)}
                  className="rounded-lg bg-brand-600 px-5 py-2.5 text-sm font-medium text-white transition hover:bg-brand-700"
                >
                  Open the first demo
                </button>
              }
            />
          )}
        </section>
      </div>
    </div>
  );
}
