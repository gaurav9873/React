import axios, {
  AxiosError,
  type AxiosInstance,
  type AxiosRequestConfig,
  type InternalAxiosRequestConfig,
} from 'axios';
import type { ApiErrorBody, ApiErrorCode, ApiSuccess, PaginationMeta } from '@/types/api';

/**
 * The one place the app talks to the network.
 *
 * Two design decisions here are the heart of the auth story, and both are common
 * interview questions:
 *
 * 1. The ACCESS TOKEN LIVES IN MEMORY (a module variable), not in localStorage.
 *    localStorage is readable by any JavaScript on the page, so a single XSS bug —
 *    in your code or in any of your 900 transitive dependencies — hands an attacker a
 *    token they can exfiltrate and replay. A module variable dies with the tab, and is
 *    not reachable from an injected <script> without already having code execution in
 *    our origin's scope at the right moment. It is not perfect, but it removes the
 *    trivially-scriptable "read and POST it somewhere" attack.
 *
 *    The cost: a full page refresh wipes it. That is exactly what the REFRESH TOKEN
 *    is for — it lives in an httpOnly cookie the browser sends automatically and JS
 *    cannot read at all, so on boot the app calls /auth/refresh once to mint a new
 *    access token. That is the `bootstrapAuth` call in AuthContext.
 *
 * 2. A SINGLE-FLIGHT REFRESH QUEUE. If ten queries fire at once and the access token
 *    has just expired, all ten get a 401. The naive interceptor sends ten refresh
 *    requests — with refresh-token rotation on the server, nine of them present an
 *    already-rotated token, which the server correctly treats as token REUSE and
 *    responds by revoking the whole family: the user is logged out at random.
 *    So the first 401 starts the refresh, and everyone else awaits that same promise.
 */

/* ------------------------------------------------------------------ */
/* Typed error                                                         */
/* ------------------------------------------------------------------ */

export class ApiError extends Error {
  readonly code: ApiErrorCode;
  readonly status: number;
  readonly details?: Record<string, string[]>;

  constructor(
    code: ApiErrorCode,
    message: string,
    status: number,
    details?: Record<string, string[]>,
  ) {
    super(message);
    this.name = 'ApiError';
    this.code = code;
    this.status = status;
    this.details = details;
  }

  /** True when retrying could plausibly succeed — the query layer keys its retry policy off this. */
  get isRetryable() {
    return this.status >= 500 || this.status === 0;
  }
}

/* ------------------------------------------------------------------ */
/* In-memory access token                                              */
/* ------------------------------------------------------------------ */

let accessToken: string | null = null;

/** Called on logout, and by anything that needs to force re-authentication. */
let onAuthFailure: (() => void) | null = null;

export const tokenStore = {
  get: () => accessToken,
  set: (token: string | null) => {
    accessToken = token;
  },
  /** AuthContext registers a callback so a dead session can clear React state. */
  onAuthFailure: (cb: () => void) => {
    onAuthFailure = cb;
  },
};

/* ------------------------------------------------------------------ */
/* Instance                                                            */
/* ------------------------------------------------------------------ */

export const http: AxiosInstance = axios.create({
  baseURL: '/api',
  // Send the httpOnly refresh cookie. Without this, /auth/refresh sees no cookie and
  // every page reload logs the user out.
  withCredentials: true,
  timeout: 15_000,
  headers: { 'Content-Type': 'application/json' },
});

http.interceptors.request.use((config: InternalAxiosRequestConfig) => {
  if (accessToken) {
    config.headers.set('Authorization', `Bearer ${accessToken}`);
  }
  return config;
});

/* ------------------------------------------------------------------ */
/* Single-flight refresh                                               */
/* ------------------------------------------------------------------ */

/** The in-flight refresh, if any. Every concurrent 401 awaits this same promise. */
let refreshPromise: Promise<string> | null = null;

async function refreshAccessToken(): Promise<string> {
  refreshPromise ??= (async () => {
    try {
      // A bare axios call, NOT `http` — going through `http` would re-enter this very
      // interceptor if the refresh itself 401s, and recurse until the stack blows.
      const res = await axios.post<ApiSuccess<{ accessToken: string }>>(
        '/api/auth/refresh',
        {},
        { withCredentials: true },
      );
      const token = res.data.data.accessToken;
      tokenStore.set(token);
      return token;
    } catch (err) {
      // The refresh token is gone, expired, or was rotated away. The session is over.
      tokenStore.set(null);
      onAuthFailure?.();
      throw err;
    } finally {
      // Clear regardless of outcome, or a failed refresh would poison every later attempt.
      refreshPromise = null;
    }
  })();

  return refreshPromise;
}

/** Axios does not model our `_retry` flag, so we widen the config type locally. */
type RetriableConfig = InternalAxiosRequestConfig & { _retry?: boolean };

http.interceptors.response.use(
  (response) => response,
  async (error: AxiosError<ApiErrorBody>) => {
    const original = error.config as RetriableConfig | undefined;
    const status = error.response?.status ?? 0;
    const code = error.response?.data?.error?.code;

    // Only an EXPIRED token is refreshable. An invalid/tampered one (UNAUTHENTICATED)
    // means the session is genuinely dead — refreshing would just fail again, so we
    // bail out immediately instead of adding a pointless round-trip to the logout path.
    const isExpired = status === 401 && code === 'TOKEN_EXPIRED';
    const isRefreshCall = original?.url?.includes('/auth/refresh');

    if (isExpired && original && !original._retry && !isRefreshCall) {
      // The flag stops an infinite loop when the retried request 401s again.
      original._retry = true;
      try {
        const token = await refreshAccessToken();
        original.headers.set('Authorization', `Bearer ${token}`);
        return http(original);
      } catch {
        // fall through to the normalised rejection below
      }
    }

    if (status === 401 && !isRefreshCall) {
      tokenStore.set(null);
      onAuthFailure?.();
    }

    return Promise.reject(normalizeError(error));
  },
);

/**
 * Collapse every failure mode — HTTP error envelope, network drop, timeout, aborted
 * request — into one `ApiError`. Every consumer downstream (React Query, forms, the
 * toast layer) then handles exactly one error type instead of sniffing at
 * `error.response?.data?.error?.message ?? error.message ?? 'Something went wrong'`.
 */
function normalizeError(error: unknown): ApiError {
  if (axios.isAxiosError<ApiErrorBody>(error)) {
    const body = error.response?.data;
    if (body?.error) {
      return new ApiError(
        body.error.code,
        body.error.message,
        error.response?.status ?? 500,
        body.error.details,
      );
    }
    if (error.code === 'ECONNABORTED') {
      return new ApiError('INTERNAL_ERROR', 'The request timed out. Please try again.', 0);
    }
    if (!error.response) {
      return new ApiError(
        'INTERNAL_ERROR',
        'Cannot reach the server. Check your connection.',
        0,
      );
    }
    return new ApiError('INTERNAL_ERROR', error.message, error.response.status);
  }
  return new ApiError('INTERNAL_ERROR', 'An unexpected error occurred.', 500);
}

/* ------------------------------------------------------------------ */
/* Envelope-unwrapping helpers                                         */
/* ------------------------------------------------------------------ */

/**
 * Unwrap `{ data }` so callers work with the payload directly. Because the server
 * guarantees the envelope, this stays a one-liner rather than leaking `res.data.data`
 * into every hook in the app.
 */
export const api = {
  get: async <T>(url: string, config?: AxiosRequestConfig): Promise<T> => {
    const res = await http.get<ApiSuccess<T>>(url, config);
    return res.data.data;
  },

  /** For list endpoints, where the caller also needs the pagination `meta`. */
  getPage: async <T>(
    url: string,
    config?: AxiosRequestConfig,
  ): Promise<{ items: T[]; meta: PaginationMeta }> => {
    const res = await http.get<ApiSuccess<T[]>>(url, config);
    return {
      items: res.data.data,
      meta: res.data.meta ?? {
        page: 1,
        pageSize: res.data.data.length,
        total: res.data.data.length,
        totalPages: 1,
        hasNextPage: false,
      },
    };
  },

  post: async <T>(url: string, body?: unknown, config?: AxiosRequestConfig): Promise<T> => {
    const res = await http.post<ApiSuccess<T>>(url, body, config);
    return res.data.data;
  },

  patch: async <T>(url: string, body?: unknown, config?: AxiosRequestConfig): Promise<T> => {
    const res = await http.patch<ApiSuccess<T>>(url, body, config);
    return res.data.data;
  },

  delete: async <T>(url: string, config?: AxiosRequestConfig): Promise<T> => {
    const res = await http.delete<ApiSuccess<T>>(url, config);
    return res.data.data;
  },
};
