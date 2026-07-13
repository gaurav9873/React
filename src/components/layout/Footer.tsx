import { Link } from 'react-router-dom';
import { ShoppingBag, Code2 } from 'lucide-react';

const SECTIONS = [
  {
    title: 'Shop',
    links: [
      { to: '/products', label: 'All products' },
      { to: '/products/infinite', label: 'Infinite scroll demo' },
      { to: '/cart', label: 'Cart' },
    ],
  },
  {
    title: 'Account',
    links: [
      { to: '/login', label: 'Sign in' },
      { to: '/register', label: 'Create account' },
      { to: '/orders', label: 'My orders' },
    ],
  },
  {
    title: 'Learn',
    links: [
      { to: '/concepts', label: 'Concepts lab' },
      { to: '/concepts/performance-memo', label: 'Performance lab' },
    ],
  },
] as const;

export function Footer() {
  return (
    <footer className="mt-auto border-t border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
      <div className="mx-auto grid max-w-7xl gap-10 px-4 py-12 sm:grid-cols-2 lg:grid-cols-4">
        <div>
          <div className="flex items-center gap-2 font-semibold">
            <span className="grid size-8 place-items-center rounded-lg bg-brand-600 text-white">
              <ShoppingBag className="size-4" aria-hidden />
            </span>
            ShopSphere
          </div>
          <p className="mt-4 max-w-xs text-sm text-slate-500 dark:text-slate-400">
            A production-shaped e-commerce app built as a complete React interview-prep
            reference — every pattern, hook and trade-off implemented for real.
          </p>
        </div>

        {SECTIONS.map((section) => (
          <nav key={section.title} aria-labelledby={`footer-${section.title}`}>
            <h2
              id={`footer-${section.title}`}
              className="text-sm font-semibold tracking-tight"
            >
              {section.title}
            </h2>
            <ul className="mt-4 space-y-2.5">
              {section.links.map((link) => (
                <li key={link.to}>
                  <Link
                    to={link.to}
                    className="text-sm text-slate-500 transition hover:text-brand-600 dark:text-slate-400"
                  >
                    {link.label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
        ))}
      </div>

      <div className="border-t border-slate-100 dark:border-slate-800">
        <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-3 px-4 py-6 text-sm text-slate-500 sm:flex-row">
          <p>Built for learning. No real payments are processed.</p>
          <a
            href="https://react.dev"
            target="_blank"
            // noopener is a security requirement, not a style choice: without it the
            // opened page gets a `window.opener` handle back to this one and can navigate
            // it to a phishing clone (reverse tabnabbing).
            rel="noopener noreferrer"
            className="inline-flex items-center gap-2 transition hover:text-brand-600"
          >
            <Code2 className="size-4" aria-hidden />
            React 19 · TypeScript · Tailwind · Express · MySQL
          </a>
        </div>
      </div>
    </footer>
  );
}
