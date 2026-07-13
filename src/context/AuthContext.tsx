import {
  createContext,
  use,
  useCallback,
  useEffect,
  useMemo,
  useReducer,
  useRef,
  type ReactNode,
} from 'react';
import { api, tokenStore, ApiError } from '@/lib/apiClient';
import type { AuthResponse, LoginPayload, RegisterPayload, User } from '@/types/api';

/**
 * Auth is the textbook case for useReducer over useState.
 *
 * With useState you would carry `user`, `isLoading`, `error` and `isBootstrapping` as
 * four independent pieces of state — and nothing stops them from contradicting each
 * other. `isLoading: true` with a non-null `error` and a stale `user` is representable,
 * and sooner or later an out-of-order response produces exactly that.
 *
 * A reducer makes the transitions explicit and the impossible states unreachable: the
 * status is ONE value, and every action moves it deterministically. That "make illegal
 * states unrepresentable" argument is the answer interviewers are listening for when
 * they ask "when would you pick useReducer over useState?" — not "when state is complex".
 */

type AuthStatus = 'bootstrapping' | 'authenticated' | 'unauthenticated' | 'submitting';

interface AuthState {
  status: AuthStatus;
  user: User | null;
  error: string | null;
}

type AuthAction =
  | { type: 'BOOTSTRAP_SUCCESS'; user: User }
  | { type: 'BOOTSTRAP_FAILURE' }
  | { type: 'SUBMIT' }
  | { type: 'AUTH_SUCCESS'; user: User }
  | { type: 'AUTH_FAILURE'; error: string }
  | { type: 'LOGOUT' };

const initialState: AuthState = {
  status: 'bootstrapping',
  user: null,
  error: null,
};

function authReducer(state: AuthState, action: AuthAction): AuthState {
  switch (action.type) {
    case 'BOOTSTRAP_SUCCESS':
      return { status: 'authenticated', user: action.user, error: null };
    case 'BOOTSTRAP_FAILURE':
      return { status: 'unauthenticated', user: null, error: null };
    case 'SUBMIT':
      // Clearing the error on submit matters: leaving the previous "wrong password"
      // visible while the next attempt is in flight is a small but real UX bug.
      return { ...state, status: 'submitting', error: null };
    case 'AUTH_SUCCESS':
      return { status: 'authenticated', user: action.user, error: null };
    case 'AUTH_FAILURE':
      return { status: 'unauthenticated', user: null, error: action.error };
    case 'LOGOUT':
      return { status: 'unauthenticated', user: null, error: null };
    default: {
      // Exhaustiveness check. Add an action type without a case and this line stops
      // compiling — the switch cannot silently fall through to a no-op.
      const exhaustive: never = action;
      return exhaustive;
    }
  }
}

/* ------------------------------------------------------------------ */
/* Context                                                             */
/* ------------------------------------------------------------------ */

interface AuthContextValue {
  user: User | null;
  status: AuthStatus;
  error: string | null;
  isAuthenticated: boolean;
  isAdmin: boolean;
  login: (payload: LoginPayload) => Promise<User>;
  register: (payload: RegisterPayload) => Promise<User>;
  logout: () => Promise<void>;
}

/**
 * `undefined` as the default — deliberately, and not `null` or a stub object.
 * It is what lets `useAuth` throw a real error when a component is rendered outside the
 * provider, instead of silently handing back a fake logged-out user and sending you on
 * a 40-minute hunt for why the header never shows the account menu.
 */
const AuthContext = createContext<AuthContextValue | undefined>(undefined);
AuthContext.displayName = 'AuthContext';

export function AuthProvider({ children }: { children: ReactNode }) {
  const [state, dispatch] = useReducer(authReducer, initialState);

  /**
   * BOOTSTRAP: trade the httpOnly refresh cookie for an access token, exactly once.
   *
   * The ref is a deduplication guard. StrictMode deliberately mounts → unmounts → remounts
   * every component in development, running each effect twice. Without the guard, the
   * bootstrap refresh fires twice — and with refresh-token ROTATION on the server, the
   * second call presents a token the first call already rotated away. The server correctly
   * reads that as token REUSE (the signature of a stolen token being replayed) and revokes
   * the whole family. You get logged out on every dev page load, by your own security
   * feature. A ref is the right tool because it survives re-renders without causing one,
   * and it survives StrictMode's fake remount because React preserves the fiber.
   *
   * ⚠️ AND THAT LAST PROPERTY IS A TRAP — one this codebase walked into and had to climb
   * back out of, so it is worth spelling out:
   *
   * The instinct is to ALSO add the usual `let cancelled = false` cleanup flag, to avoid
   * dispatching into an unmounted tree. Combine the two and the app deadlocks:
   *
   *   mount 1   → ref is false → set true → fire the request, register the cleanup
   *   unmount   → StrictMode's fake unmount runs the cleanup → cancelled = true
   *   mount 2   → ref is ALREADY TRUE (it survived) → return early, fire nothing
   *   response  → lands from mount 1, but `cancelled` is true → dispatch is skipped
   *
   * Nothing ever dispatches. `status` stays 'bootstrapping' forever, ProtectedRoute shows
   * "Restoring your session…" for eternity, and no error appears anywhere to explain it.
   * The two guards are individually correct and jointly fatal: one says "only run once",
   * the other says "ignore the result of the run that was thrown away" — and after
   * StrictMode, those are the SAME run.
   *
   * The fix is to keep the dedupe and drop the cancel. Dispatching to a genuinely
   * unmounted component is a harmless no-op in React 18+ (the old "can't perform a state
   * update on an unmounted component" warning was removed precisely because it drove
   * people to write exactly this bug). One request, one dispatch, no deadlock.
   */
  const didBootstrap = useRef(false);

  useEffect(() => {
    if (didBootstrap.current) return;
    didBootstrap.current = true;

    (async () => {
      try {
        // The access token only lives in memory, so a page refresh has none. But the
        // httpOnly refresh cookie survived — trade it for a fresh access token.
        const auth = await api.post<AuthResponse>('/auth/refresh');
        tokenStore.set(auth.accessToken);
        dispatch({ type: 'BOOTSTRAP_SUCCESS', user: auth.user });
      } catch {
        // No cookie, or it expired, or the API is down. All of these mean the same thing
        // to the UI — "you are not logged in" — and none of them is an error state worth
        // showing. What matters is that the status LEAVES 'bootstrapping': a bootstrap
        // that can hang is a protected route that can hang.
        dispatch({ type: 'BOOTSTRAP_FAILURE' });
      }
    })();
  }, []);

  // The axios interceptor lives outside React and cannot dispatch. This is the bridge:
  // when a refresh finally fails mid-session, the interceptor calls this and React state
  // catches up with reality (user is logged out) instead of showing a phantom session.
  useEffect(() => {
    tokenStore.onAuthFailure(() => dispatch({ type: 'LOGOUT' }));
  }, []);

  const authenticate = useCallback(
    async (path: '/auth/login' | '/auth/register', payload: LoginPayload | RegisterPayload) => {
      dispatch({ type: 'SUBMIT' });
      try {
        const auth = await api.post<AuthResponse>(path, payload);
        tokenStore.set(auth.accessToken);
        dispatch({ type: 'AUTH_SUCCESS', user: auth.user });
        return auth.user;
      } catch (err) {
        const message =
          err instanceof ApiError ? err.message : 'Something went wrong. Please try again.';
        dispatch({ type: 'AUTH_FAILURE', error: message });
        // Re-thrown so the calling form can keep the user on the page and focus the
        // first bad field. The context owns the *state*; the form owns the *reaction*.
        throw err;
      }
    },
    [],
  );

  const login = useCallback(
    (payload: LoginPayload) => authenticate('/auth/login', payload),
    [authenticate],
  );

  const register = useCallback(
    (payload: RegisterPayload) => authenticate('/auth/register', payload),
    [authenticate],
  );

  const logout = useCallback(async () => {
    try {
      // Tell the server to revoke the refresh token. Skipping this leaves a valid
      // refresh cookie alive for days — "logout" that only clears client state is not
      // logout, and interviewers do ask.
      await api.post('/auth/logout');
    } catch {
      // Even if the network call fails, the local session must still end.
    } finally {
      tokenStore.set(null);
      dispatch({ type: 'LOGOUT' });
    }
  }, []);

  /**
   * THE canonical Context performance bug: passing `{ user, login, logout }` inline
   * creates a new object every render, so every consumer re-renders every time this
   * provider renders — even the ones that only read `logout`, which never changed.
   * `useMemo` keeps the value referentially stable, and the callbacks above are wrapped
   * in `useCallback` so they are stable inputs to that memo.
   */
  const value = useMemo<AuthContextValue>(
    () => ({
      user: state.user,
      status: state.status,
      error: state.error,
      isAuthenticated: state.status === 'authenticated',
      isAdmin: state.user?.role === 'admin',
      login,
      register,
      logout,
    }),
    [state.user, state.status, state.error, login, register, logout],
  );

  return <AuthContext value={value}>{children}</AuthContext>;
}

/**
 * React 19 replaces `useContext(AuthContext)` with `use(AuthContext)`. Unlike every
 * other hook, `use` may be called conditionally — inside an if, inside a loop — because
 * it is not tied to the hook call-order slot mechanism.
 *
 * Always ship the context WITH its consumer hook and never export the raw context: the
 * hook is where the "did you forget the provider?" guard lives.
 */
export function useAuth(): AuthContextValue {
  const context = use(AuthContext);
  if (context === undefined) {
    throw new Error('useAuth must be used within an <AuthProvider>.');
  }
  return context;
}
