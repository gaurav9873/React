import { QueryClient } from '@tanstack/react-query';
import { ApiError } from './apiClient';

/**
 * Server state vs client state — the distinction that most React state-management
 * questions are really about.
 *
 * SERVER state (products, orders, the user) is not owned by this app. It is a cached
 * copy of something that lives in MySQL and can change without us knowing. It needs
 * caching, deduplication, background refetching, and staleness rules.
 * -> React Query.
 *
 * CLIENT state (the cart, the theme, whether the drawer is open) is owned by this app,
 * is synchronous, and has no server counterpart until checkout.
 * -> Redux Toolkit / Context (see src/store, src/context).
 *
 * Putting server state in Redux is the classic over-engineering mistake: you end up
 * hand-writing loading flags, error flags, cache invalidation and refetch logic that
 * React Query already gives you. Putting client state in React Query is equally wrong.
 */
export function createQueryClient() {
  return new QueryClient({
    defaultOptions: {
      queries: {
        // How long data is considered fresh. Within this window, remounting a component
        // that uses the same key serves the cache with ZERO network requests.
        // The default is 0 — meaning every mount refetches — which is why apps that
        // "feel slow" so often just need a staleTime.
        staleTime: 60_000,

        // How long an unused (no observers) cache entry survives before garbage
        // collection. Longer than staleTime so back-navigation is instant: the data
        // renders from cache immediately, then revalidates in the background.
        gcTime: 5 * 60_000,

        // Refetching on every window focus is noisy for a catalogue; it makes sense
        // for a dashboard. Turned off here and enabled per-query where it earns its keep.
        refetchOnWindowFocus: false,

        retry: (failureCount, error) => {
          // Never retry a 4xx: a 404 will still be a 404, and retrying a 401 three
          // times just slows the redirect to the login page. Only retry what a retry
          // could actually fix — 5xx and network failures.
          if (error instanceof ApiError && !error.isRetryable) return false;
          return failureCount < 2;
        },

        // Exponential backoff, capped. Hammering a struggling server at a fixed interval
        // is how a partial outage becomes a full one.
        retryDelay: (attempt) => Math.min(1000 * 2 ** attempt, 8000),
      },
      mutations: {
        // A mutation is a side effect (charge a card, place an order). Retrying it
        // automatically risks doing it twice. Retries here must be an explicit,
        // idempotency-key-backed decision, never a default.
        retry: false,
      },
    },
  });
}
