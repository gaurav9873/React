import { isRouteErrorResponse, useRouteError, useNavigate } from 'react-router-dom';
import { AlertTriangle, RotateCw, Home } from 'lucide-react';

/**
 * React Router's error element. It catches what a React error boundary catches inside the
 * routed subtree, PLUS route-level failures (a bad loader, an unmatched route response),
 * and — importantly for this app — a lazy chunk that failed to download.
 *
 * That last case is the one that actually happens in production: a user has the tab open,
 * you deploy, the hashed chunk filenames change, and their next navigation requests a
 * file that no longer exists on the CDN. A plain "Something went wrong" leaves them
 * stuck; a hard reload fetches the new index.html and fixes it. So we detect it and offer
 * exactly that.
 */
export function RouteErrorBoundary() {
  const error = useRouteError();
  const navigate = useNavigate();

  const isChunkLoadError =
    error instanceof Error &&
    /Failed to fetch dynamically imported module|Importing a module script failed|ChunkLoadError/i.test(
      error.message,
    );

  let title = 'Something went wrong';
  let description =
    'An unexpected error occurred while rendering this page. You can try again, or head back home.';

  if (isChunkLoadError) {
    title = 'A new version is available';
    description =
      'This page could not be loaded because the app was updated while your tab was open. Reloading will pick up the latest version.';
  } else if (isRouteErrorResponse(error)) {
    title = `${error.status} — ${error.statusText}`;
    description = error.data?.message ?? description;
  }

  return (
    <main className="mx-auto flex min-h-[60vh] max-w-lg flex-col items-center justify-center px-4 text-center">
      <div className="mb-5 rounded-full bg-rose-100 p-4 text-rose-600 dark:bg-rose-950 dark:text-rose-400">
        <AlertTriangle className="size-8" aria-hidden />
      </div>

      <h1 className="text-2xl font-semibold tracking-tight">{title}</h1>
      <p className="mt-2 text-slate-600 dark:text-slate-400">{description}</p>

      {/* The raw error is for developers, and only ever in development. Rendering a stack
          trace in production leaks file paths and internal structure to an attacker. */}
      {import.meta.env.DEV && error instanceof Error && (
        <pre className="mt-6 max-h-48 w-full overflow-auto rounded-lg bg-slate-900 p-4 text-left text-xs text-rose-300">
          {error.stack ?? error.message}
        </pre>
      )}

      <div className="mt-8 flex gap-3">
        <button
          type="button"
          onClick={() => window.location.reload()}
          className="inline-flex items-center gap-2 rounded-lg bg-brand-600 px-4 py-2.5 text-sm font-medium text-white transition hover:bg-brand-700"
        >
          <RotateCw className="size-4" aria-hidden />
          Reload page
        </button>
        <button
          type="button"
          onClick={() => navigate('/')}
          className="inline-flex items-center gap-2 rounded-lg px-4 py-2.5 text-sm font-medium ring-1 ring-slate-300 transition hover:bg-slate-100 dark:ring-slate-700 dark:hover:bg-slate-800"
        >
          <Home className="size-4" aria-hidden />
          Go home
        </button>
      </div>
    </main>
  );
}
