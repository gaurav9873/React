import { useCallback, useRef, useState } from 'react';
import { useIntersectionObserver } from './useIntersectionObserver';

interface UseInfiniteScrollOptions<T> {
  fetchPage: (page: number) => Promise<T[]>;
  pageSize?: number;
}

export function useInfiniteScroll<T>({ fetchPage, pageSize = 10 }: UseInfiniteScrollOptions<T>) {
  const [items, setItems] = useState<T[]>([]);
  const [page, setPage] = useState(0);
  const [loading, setLoading] = useState(false);
  const [hasMore, setHasMore] = useState(true);
  const sentinelRef = useRef<HTMLDivElement>(null);
  const entry = useIntersectionObserver(sentinelRef, { threshold: 0.1 });

  const loadMore = useCallback(async () => {
    if (loading || !hasMore) return;
    setLoading(true);
    try {
      const nextPage = page + 1;
      const data = await fetchPage(nextPage);
      setItems((prev) => [...prev, ...data]);
      setPage(nextPage);
      if (data.length < pageSize) setHasMore(false);
    } finally {
      setLoading(false);
    }
  }, [fetchPage, hasMore, loading, page, pageSize]);

  if (entry?.isIntersecting && hasMore && !loading) {
    void loadMore();
  }

  return { items, loading, hasMore, sentinelRef, loadMore } as const;
}
