import { StrictMode } from 'react';
import { render, screen, waitFor } from '@testing-library/react';
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { http, HttpResponse } from 'msw';
import { server } from '@/test/msw/server';
import { AuthProvider, useAuth } from './AuthContext';

/**
 * A REGRESSION TEST for a bug that shipped and had to be dug out of a browser.
 *
 * The symptom was not an error. It was silence: every protected route sat on "Restoring
 * your session…" forever, on every page load, with a clean console. The cause was two
 * individually-correct guards that are jointly fatal (the full autopsy is in the comment
 * above the bootstrap effect in AuthContext.tsx):
 *
 *   - a `useRef` dedupe, so StrictMode's double-mount cannot fire two refresh calls —
 *     which, against a server that rotates refresh tokens, would look like token theft;
 *   - a `let cancelled = false` cleanup flag, so the response is ignored after unmount.
 *
 * StrictMode's fake unmount trips the cancel flag, and its remount hits the ref guard and
 * fires nothing. The one request in flight resolves into a `cancelled` check that throws
 * its result away. Nothing ever dispatches.
 *
 * The critical detail: this test MUST render inside <StrictMode>. Without it, the
 * component mounts once, no cleanup runs, the dispatch lands, and the test passes against
 * code that is completely broken in the real app — which renders in StrictMode.
 */

beforeAll(() => server.listen({ onUnhandledRequest: 'error' }));
afterEach(() => server.resetHandlers());
afterAll(() => server.close());

function AuthProbe() {
  const { status, user } = useAuth();
  return (
    <div>
      <span data-testid="status">{status}</span>
      <span data-testid="user">{user?.name ?? 'none'}</span>
    </div>
  );
}

const renderInStrictMode = () =>
  render(
    <StrictMode>
      <AuthProvider>
        <AuthProbe />
      </AuthProvider>
    </StrictMode>,
  );

describe('AuthProvider bootstrap', () => {
  it('leaves the bootstrapping state when there is no refresh cookie', async () => {
    // The default handler answers /auth/refresh with a 401 — the normal first-visit case.
    renderInStrictMode();

    // The assertion that would have caught the deadlock. A status stuck on 'bootstrapping'
    // is not a cosmetic bug: ProtectedRoute blocks on it, so it hangs the entire app.
    await waitFor(() => {
      expect(screen.getByTestId('status')).toHaveTextContent('unauthenticated');
    });
  });

  it('restores the session when the refresh cookie is valid', async () => {
    server.use(
      http.post('/api/auth/refresh', () =>
        HttpResponse.json({
          data: {
            user: {
              id: 1,
              name: 'Ada Lovelace',
              email: 'ada@shopsphere.dev',
              role: 'customer',
              avatarUrl: null,
              createdAt: '2026-01-01T00:00:00.000Z',
            },
            accessToken: 'fresh-access-token',
            expiresIn: 900,
          },
        }),
      ),
    );

    renderInStrictMode();

    await waitFor(() => {
      expect(screen.getByTestId('status')).toHaveTextContent('authenticated');
    });
    expect(screen.getByTestId('user')).toHaveTextContent('Ada Lovelace');
  });

  /**
   * The other half of the guard. StrictMode must NOT produce two refresh calls: with
   * refresh-token rotation on the server, the second one presents an already-rotated token,
   * the server reads that as a replayed/stolen token, and it revokes the entire family —
   * logging the user out as a direct consequence of a dev-only React behaviour.
   */
  it('fires exactly one refresh request despite StrictMode double-mounting', async () => {
    const refreshCalls = vi.fn();

    server.use(
      http.post('/api/auth/refresh', () => {
        refreshCalls();
        return HttpResponse.json(
          { error: { code: 'UNAUTHENTICATED', message: 'No refresh token' } },
          { status: 401 },
        );
      }),
    );

    renderInStrictMode();

    await waitFor(() => {
      expect(screen.getByTestId('status')).toHaveTextContent('unauthenticated');
    });

    expect(refreshCalls).toHaveBeenCalledTimes(1);
  });
});
