import { useQuery } from '@tanstack/react-query';
import { keys } from '@/lib/queryKeys';
import { fetchCategories } from '../api/productApi';

/**
 * Categories are REFERENCE DATA: a short list that changes when a merchandiser adds a
 * category, i.e. roughly never, and certainly not during a user's session.
 *
 * So the interesting knob is `staleTime`, and it is worth being precise about what the two
 * timers actually do, because they are constantly confused:
 *
 *   - staleTime: how long the data is considered FRESH. While fresh, React Query will not
 *     refetch it — not on mount, not on window focus, not on reconnect. It just serves the
 *     cache. This is the one that eliminates requests.
 *   - gcTime (formerly cacheTime): how long UNUSED data survives in memory after the last
 *     component observing it unmounts. It has nothing to do with freshness; it only decides
 *     when the entry is garbage-collected.
 *
 * The default `staleTime: 0` means "stale immediately", which is why a default useQuery
 * refetches on every mount — perfectly correct for a live order status, and completely
 * wasted bandwidth for a filter sidebar that renders on every catalogue page. An hour of
 * freshness here means the category list is fetched once per session, full stop.
 */
export function useCategories() {
  return useQuery({
    queryKey: keys.categories.all,
    queryFn: ({ signal }) => fetchCategories(signal),
    staleTime: 60 * 60_000,
    gcTime: 24 * 60 * 60_000,
    // The filter sidebar re-mounts every time the mobile drawer opens. Refetching a list
    // of eight categories each time would be pure noise.
    refetchOnWindowFocus: false,
  });
}
