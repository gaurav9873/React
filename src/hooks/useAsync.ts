import { useCallback, useEffect, useRef, useState } from 'react';

export type AsyncStatus = 'idle' | 'pending' | 'success' | 'error';

/**
 * A discriminated union, not four independent fields.
 *
 * With `{ status, data, error }` as loose optional fields, `{ status: 'error', data: [...] }`
 * is representable — and sooner or later an out-of-order response produces exactly that, and
 * you render a success UI next to an error banner. A union makes the impossible states
 * UNREPRESENTABLE: TypeScript will not let you read `state.data` until you have narrowed
 * `state.status` to `'success'`. "Make illegal states unrepresentable" is the phrase.
 */
export type AsyncState<T, E = Error> =
  | { status: 'idle'; data: null; error: null }
  | { status: 'pending'; data: null; error: null }
  | { status: 'success'; data: T; error: null }
  | { status: 'error'; data: null; error: E };

const IDLE = { status: 'idle', data: null, error: null } as const;

export interface UseAsyncOptions {
  /** Run once on mount (e.g. loading the cart). Default false: the caller calls `execute`. */
  immediate?: boolean;
}

/**
 * A state machine for ANY promise: idle → pending → success | error.
 *
 * WHEN TO USE: one-shot imperative async work that is NOT a cacheable server read —
 * submitting an order, uploading an avatar, calling `navigator.share`. React Query's
 * `useMutation` is the production answer for the server-write case; this is the
 * dependency-free version, and the one an interviewer asks you to write.
 *
 * WHEN NOT TO USE: for GET-style server state. That is `useQuery` — see the long note in
 * `useFetch` about dedup/caching/refetching, all of which this hook lacks by design.
 *
 * The two correctness details:
 *
 *  1. UNMOUNT CANCELLATION. `mountedRef` is flipped false on unmount and every `setState` is
 *     guarded by it. A promise cannot be un-awaited, so this is the only way to stop a
 *     resolved promise writing into a component that no longer exists. (An `AbortController`
 *     is better where the underlying API supports it — see `useFetch` — but `useAsync` accepts
 *     an ARBITRARY promise, and an arbitrary promise is not abortable.)
 *
 *  2. STALE-RESULT REJECTION. `callId` increments per invocation; a result whose id is not the
 *     latest is discarded. Click "Place order" twice quickly and the first (slower) response
 *     must not overwrite the second. Same race as `useFetch`, same fix.
 */
export function useAsync<T, Args extends unknown[] = []>(
  asyncFn: (...args: Args) => Promise<T>,
  options: UseAsyncOptions = {},
) {
  const { immediate = false } = options;

  const [state, setState] = useState<AsyncState<T>>(IDLE);

  const mountedRef = useRef(true);
  const callIdRef = useRef(0);

  // Latest-ref pattern, so an inline `async () => api.post(...)` does not change `execute`'s
  // identity on every render (which would break any effect or memo depending on it).
  const asyncFnRef = useRef(asyncFn);
  useEffect(() => {
    asyncFnRef.current = asyncFn;
  }, [asyncFn]);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  const execute = useCallback(async (...args: Args): Promise<T | undefined> => {
    const callId = ++callIdRef.current;
    setState({ status: 'pending', data: null, error: null });

    try {
      const data = await asyncFnRef.current(...args);
      if (!mountedRef.current || callId !== callIdRef.current) return;
      setState({ status: 'success', data, error: null });
      return data;
    } catch (error) {
      if (!mountedRef.current || callId !== callIdRef.current) return;
      setState({
        status: 'error',
        data: null,
        error: error instanceof Error ? error : new Error(String(error)),
      });
      // Deliberately NOT re-thrown. The error is already in state, and an unhandled rejection
      // from a fire-and-forget `execute()` in an onClick would otherwise blow up the console.
      // Callers who want to branch can inspect the returned value / the state.
      return undefined;
    }
  }, []);

  const reset = useCallback(() => {
    // Bumping the id invalidates any in-flight call, so a late response cannot resurrect a
    // state the user just dismissed.
    callIdRef.current += 1;
    setState(IDLE);
  }, []);

  useEffect(() => {
    if (immediate) void execute(...([] as unknown[] as Args));
  }, [immediate, execute]);

  return {
    ...state,
    execute,
    reset,
    isIdle: state.status === 'idle',
    isPending: state.status === 'pending',
    isSuccess: state.status === 'success',
    isError: state.status === 'error',
  } as const;
}
