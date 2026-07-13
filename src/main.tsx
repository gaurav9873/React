import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { RouterProvider } from 'react-router-dom';
import { AppProviders } from '@/app/AppProviders';
import { router } from '@/app/router';
import './index.css';

const rootElement = document.getElementById('root');
if (!rootElement) {
  throw new Error('Root element #root was not found in index.html');
}

/**
 * StrictMode is DEVELOPMENT-ONLY (it compiles away in production builds) and it
 * deliberately makes your app misbehave, in order to surface bugs that would otherwise
 * only appear later — under concurrent rendering, or under React's future ability to
 * preserve and restore component state across unmounts:
 *
 *   - it double-invokes render, state initialisers and reducers, to catch impure renders;
 *   - it MOUNTS, UNMOUNTS AND REMOUNTS every component once, running every effect twice
 *     — which catches missing cleanups, double subscriptions and non-idempotent setup.
 *
 * "My effect runs twice / my API is called twice in dev" is that second behaviour, and
 * the fix is essentially never to delete StrictMode. It is to write an effect that is
 * SAFE to run twice: abort the request in the cleanup, guard a genuine one-shot with a
 * ref (see AuthContext's bootstrap), or move the fetch out of the effect entirely and
 * into a data library. If double-invoking breaks an effect, that effect has a real bug
 * which would have found you in production regardless.
 */
createRoot(rootElement).render(
  <StrictMode>
    <AppProviders>
      <RouterProvider router={router} />
    </AppProviders>
  </StrictMode>,
);
