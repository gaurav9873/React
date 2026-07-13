import { useEffect, useRef, useState, type ReactNode } from 'react';

export type FetchStatus = 'idle' | 'loading' | 'success' | 'error';

export interface DataFetcherApi<T> {
  status: FetchStatus;
  data: T | null;
  error: Error | null;
  refetch: () => void;
}

export interface DataFetcherProps<T> {
  /** Any promise-returning function — the component does not care where the data comes from. */
  fetcher: () => Promise<T>;
  /** Changing this re-runs the fetcher. Like a `useEffect` dep list, but as a prop. */
  fetchKey?: string;
  children: (api: DataFetcherApi<T>) => ReactNode;
}

/**
 * The GENERIC render-prop component: it owns async state and renders whatever you say.
 *
 * ⚠️  Being generic is exactly why the render-prop version has a problem the hook version does
 * not, and it is the problem that killed the pattern for logic reuse. Compose three of these
 * and you get the PYRAMID OF DOOM:
 *
 *     <AuthProvider>{(auth) => (
 *       <DataFetcher fetcher={() => getCart(auth.user.id)}>{(cart) => (
 *         <DataFetcher fetcher={() => getRecommendations(cart.data)}>{(recs) => (
 *           <Toggle>{(t) => (
 *             <MouseTracker>{(mouse) => (
 *               …six levels of indentation before a single <div> appears
 *             )}</MouseTracker>
 *           )}</Toggle>
 *         )}</DataFetcher>
 *       )}</DataFetcher>
 *     )}</AuthProvider>
 *
 * Each layer is a real component in the tree, so you also pay for it in DevTools and in
 * reconciliation. The hook version is flat:
 *
 *     const auth = useAuth();
 *     const cart = useQuery(...);
 *     const recs = useQuery(...);
 *
 * That flattening — not performance — is why hooks won.
 *
 * ✅ WHERE RENDER PROPS STILL WIN, and it is a real place:
 *    when the CONSUMER must control the rendering, and the component must control the state
 *    AND supply structure. HEADLESS components live here:
 *      - `<Formik>` / react-hook-form's `<Controller render={…} />`
 *      - react-window / TanStack Virtual: the library computes which rows are visible and the
 *        consumer renders each row however they like.
 *      - Downshift, react-table, @react-aria: behaviour + prop getters, zero markup.
 *      - `<AutoSizer>{({width, height}) => …}</AutoSizer>` — the component MUST render the
 *        measuring div; a hook cannot render a div for you.
 *    Notice the tell: in every one of those, the component renders SOMETHING structural, or the
 *    consumer needs to be handed per-item data. Pure logic reuse → hook. Logic + structure →
 *    render prop.
 */
export function DataFetcher<T>({ fetcher, fetchKey = '', children }: DataFetcherProps<T>) {
  const [state, setState] = useState<{
    status: FetchStatus;
    data: T | null;
    error: Error | null;
  }>({ status: 'idle', data: null, error: null });

  const [nonce, setNonce] = useState(0);

  // The same race guard as `useFetch`: a slow response for an old key must not overwrite a
  // fast response for the current one.
  const requestId = useRef(0);
  const fetcherRef = useRef(fetcher);
  fetcherRef.current = fetcher;

  useEffect(() => {
    const id = ++requestId.current;
    let cancelled = false;

    setState({ status: 'loading', data: null, error: null });

    fetcherRef
      .current()
      .then((data) => {
        if (cancelled || id !== requestId.current) return;
        setState({ status: 'success', data, error: null });
      })
      .catch((error: unknown) => {
        if (cancelled || id !== requestId.current) return;
        setState({
          status: 'error',
          data: null,
          error: error instanceof Error ? error : new Error(String(error)),
        });
      });

    return () => {
      cancelled = true;
    };
    // `fetcher` is deliberately NOT a dep — it is nearly always an inline arrow, and depending
    // on it would refetch on every render forever. `fetchKey` is the explicit, honest
    // dependency, and it is exactly what React Query calls a query key.
  }, [fetchKey, nonce]);

  return <>{children({ ...state, refetch: () => setNonce((n) => n + 1) })}</>;
}
