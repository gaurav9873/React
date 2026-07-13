import type { ComponentPropsWithRef } from 'react';
import { ChevronRight } from 'lucide-react';
import { Link } from 'react-router-dom';
import { cn } from '@/lib/cn';

export interface BreadcrumbItem {
  label: string;
  /** Omit on the last (current) item — you do not link to where you already are. */
  to?: string;
}

export interface BreadcrumbsProps extends Omit<ComponentPropsWithRef<'nav'>, 'children'> {
  items: BreadcrumbItem[];
}

export function Breadcrumbs({ items, className, ...props }: BreadcrumbsProps) {
  return (
    // `aria-label` on the <nav> is not optional decoration: a page routinely has several
    // landmarks with role="navigation" (primary nav, footer nav, breadcrumbs). A screen
    // reader's landmark list shows them all, and without labels they are three identical
    // entries called "navigation". The label is how the user tells them apart.
    <nav
      aria-label="Breadcrumb"
      className={cn('text-sm', className)}
      {...props}
    >
      <ol className="flex flex-wrap items-center gap-1.5">
        {items.map((item, index) => {
          const isLast = index === items.length - 1;

          return (
            <li key={`${item.label}-${index}`} className="flex items-center gap-1.5">
              {index > 0 && (
                // The separator is presentational. If it were announced, the user would
                // hear "Home, greater than, Electronics, greater than, Laptops" — the list
                // structure already communicates the hierarchy.
                <ChevronRight
                  aria-hidden="true"
                  className="size-3.5 shrink-0 text-slate-400 dark:text-slate-600"
                />
              )}

              {isLast || !item.to ? (
                // `aria-current="page"` marks *which* crumb is the page you are on. Bolder
                // text says that to sighted users only; this says it to everyone.
                <span
                  aria-current={isLast ? 'page' : undefined}
                  className="font-medium text-slate-900 dark:text-slate-100"
                >
                  {item.label}
                </span>
              ) : (
                <Link
                  to={item.to}
                  className={cn(
                    'rounded-sm text-slate-500 transition-colors hover:text-slate-900',
                    'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-500',
                    'dark:text-slate-400 dark:hover:text-slate-100',
                  )}
                >
                  {item.label}
                </Link>
              )}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
