import { Link } from 'react-router-dom';
import { SearchX } from 'lucide-react';

export function NotFoundPage() {
  return (
    <div className="mx-auto flex min-h-[60vh] max-w-md flex-col items-center justify-center px-4 text-center">
      <div className="rounded-full bg-slate-100 p-5 text-slate-500 dark:bg-slate-800">
        <SearchX className="size-9" aria-hidden />
      </div>

      {/* h1, not a styled div: it is the page's real heading, and it is the first thing a
          screen reader user lands on when focus moves to <main> after navigation. */}
      <h1 className="mt-6 text-3xl font-bold tracking-tight">Page not found</h1>
      <p className="mt-3 text-slate-600 dark:text-slate-400">
        The page you were looking for does not exist, or it has moved.
      </p>

      <div className="mt-8 flex gap-3">
        <Link
          to="/"
          className="rounded-lg bg-brand-600 px-5 py-2.5 text-sm font-medium text-white transition hover:bg-brand-700"
        >
          Go home
        </Link>
        <Link
          to="/products"
          className="rounded-lg px-5 py-2.5 text-sm font-medium ring-1 ring-slate-300 transition hover:bg-slate-50 dark:ring-slate-700 dark:hover:bg-slate-800"
        >
          Browse products
        </Link>
      </div>
    </div>
  );
}
