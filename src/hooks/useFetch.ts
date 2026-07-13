import { useCallback, useEffect, useRef, useState } from 'react';

export interface FetchState<T> {
  data: T | null;
  loading: boolean;
  error: Error | null;
}

/**
 * ============================================================================
 *  READ THIS BEFORE USING useFetch IN THIS APP: React Query supersedes it.
 * ============================================================================
 *
 * This hook is the answer to "write a data-fetching hook from scratch" — the thing you build
 * when you have no library, and the thing an interviewer asks you to build so they can see
 * whether you know about the two bugs it exists to fix:
 *
 *  1) CANCELLATION (AbortController). When the component unmounts mid-flight, or the URL
 *     changes, the in-flight request must be aborted. Otherwise its `.then` eventually calls
 *     `setState` on a component that is gone.
 *
 *  2) THE RACE CONDITION — the real reason this is a hard problem.
 *     The user types "a", then "ab". Two requests go out. The "a" request hits a cold cache
 *     and takes 800ms; the "ab" request hits a warm one and takes 60ms. The responses arrive
 *     in the order ab → a. Without protection, the LAST response to arrive wins, so the user
 *     sees results for "a" while "ab" is in the box. This is not theoretical: it is the single
 *     most common bug in hand-rolled search.
 *
 *     TWO defences are used below, and you want to be able to name both:
 *       - `controller.abort()` in the effect cleanup — the previous request is cancelled the
 *         moment a new one starts, so it never resolves at all.
 *       - a monotonically increasing `requestId` — belt and braces. Even if a response somehow
 *         lands after abort (an abort is not instantaneous, and non-fetch transports may not
 *         support it at all), we compare its id against the latest and drop stale ones.
 *
 * WHAT REACT QUERY GIVES YOU THAT THIS DOES NOT — be honest about this in an interview, it is
 * the difference between "I can write a hook" and "I know why I would not":
 *   - REQUEST DEDUPLICATION: ten components asking for the same key issue ONE request. Here,
 *     ten components = ten fetches.
 *   - A CACHE, keyed and shared: navigating back to a product shows it instantly. Here, every
 *     mount refetches from zero and the user stares at a spinner they have already seen.
 *   - BACKGROUND REFETCH + `staleTime`: serve cache instantly, revalidate quietly, on window
 *     focus / reconnect / interval.
 *   - RETRIES with exponential backoff, and the judgement not to retry a 404.
 *   - MUTATIONS with optimistic updates and rollback, plus cache invalidation.
 *   - PAGINATION / INFINITE QUERIES that keep previous data instead of flashing a spinner.
 *   - DEVTOOLS — you can *see* the cache, which changes how you debug.
 *   - SSR/hydration, request suspension, structural sharing…
 *
 * So: this file is here to be READ and explained. Production code in `src/features/**` uses
 * `@tanstack/react-query`. The one place a hook like this remains legitimate is a tiny app or
 * a single one-off call where pulling in a cache library is genuinely more machinery than the
 * problem deserves.
 */
export function useFetch<T>(url: string | null, init?: RequestInit): FetchState<T> & {
  refetch: () => void;
} {
  const [state, setState] = useState<FetchState<T>>({
    data: null,
    // `loading` starts true when there is a url, so the first paint is a skeleton and not an
    // empty state that flickers into content.
    loading: url !== null,
    error: null,
  });

  const [nonce, setNonce] = useState(0);

  // The race-condition guard. A ref, because bumping it must not cause a render.
  const latestRequestId = useRef(0);

  // `init` is nearly always an inline object literal. Serialising it keeps the effect from
  // re-firing every render — the same problem `useEventListener` solves for `options`.
  const initKey = JSON.stringify(init ?? null);

  const refetch = useCallback(() => setNonce((n) => n + 1), []);

  useEffect(() => {
    if (url === null) {
      setState({ data: null, loading: false, error: null });
      return;
    }

    const requestId = ++latestRequestId.current;
    const controller = new AbortController();

    setState((prev) => ({ ...prev, loading: true, error: null }));

    (async () => {
      try {
        const parsedInit = (initKey === 'null' ? undefined : JSON.parse(initKey)) as
          | RequestInit
          | undefined;

        const response = await fetch(url, { ...parsedInit, signal: controller.signal });

        // fetch does NOT reject on 4xx/5xx — only on a network failure. Forgetting this is
        // why so many hand-rolled hooks happily set `data` to an HTML error page.
        if (!response.ok) {
          throw new Error(`Request failed: ${response.status} ${response.statusText}`);
        }

        const data = (await response.json()) as T;

        // Stale-response guard: a newer request has already been issued, so this answer is for
        // a question nobody is asking any more. Drop it.
        if (requestId !== latestRequestId.current) return;

        setState({ data, loading: false, error: null });
      } catch (error) {
        // An abort is not a failure — it is us cancelling on purpose. Surfacing it as an error
        // would flash "Something went wrong" every time the user types another character.
        if (error instanceof DOMException && error.name === 'AbortError') return;
        if (requestId !== latestRequestId.current) return;

        setState({
          data: null,
          loading: false,
          error: error instanceof Error ? error : new Error(String(error)),
        });
      }
    })();

    return () => controller.abort();
  }, [url, initKey, nonce]);

  return { ...state, refetch };
}
