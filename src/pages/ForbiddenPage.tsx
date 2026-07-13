import { Link } from 'react-router-dom';
import { ShieldX } from 'lucide-react';
import { useAuth } from '@/context/AuthContext';

/**
 * 403, not 401 — and the distinction is worth being precise about, because interviewers
 * use it as a proxy for whether you actually understand auth:
 *
 *   401 Unauthorized  — "I don't know who you are." Logging in could fix it.
 *   403 Forbidden     — "I know exactly who you are, and you still may not do this."
 *                       Logging in again changes nothing; you lack the ROLE.
 *
 * So this page must never offer a "sign in" button to an already-authenticated user.
 * That is a UX dead end: they log in, land back here, and try again forever.
 */
export function ForbiddenPage() {
  const { isAuthenticated, user } = useAuth();

  return (
    <div className="mx-auto flex min-h-[60vh] max-w-md flex-col items-center justify-center px-4 text-center">
      <div className="rounded-full bg-amber-100 p-5 text-amber-600 dark:bg-amber-950 dark:text-amber-400">
        <ShieldX className="size-9" aria-hidden />
      </div>

      <h1 className="mt-6 text-3xl font-bold tracking-tight">Access denied</h1>

      <p className="mt-3 text-slate-600 dark:text-slate-400">
        {isAuthenticated ? (
          <>
            You are signed in as <strong>{user?.name}</strong>, but this area requires an
            administrator account.
          </>
        ) : (
          'You need to be signed in with the right permissions to view this page.'
        )}
      </p>

      <div className="mt-8 flex gap-3">
        <Link
          to="/"
          className="rounded-lg bg-brand-600 px-5 py-2.5 text-sm font-medium text-white transition hover:bg-brand-700"
        >
          Go home
        </Link>
        {!isAuthenticated && (
          <Link
            to="/login"
            className="rounded-lg px-5 py-2.5 text-sm font-medium ring-1 ring-slate-300 transition hover:bg-slate-50 dark:ring-slate-700 dark:hover:bg-slate-800"
          >
            Sign in
          </Link>
        )}
      </div>
    </div>
  );
}
