import { useCallback } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  Zap,
  ShieldCheck,
  Layers,
  Boxes,
  FlaskConical,
  Database,
} from 'lucide-react';
import { useProducts } from '@/features/products/hooks/useProducts';
import { ProductCard } from '@/features/products/components/ProductCard';
import { ProductCardSkeleton } from '@/components/ui';
import { useAppDispatch } from '@/store';
import { addItem, openCart } from '@/store/cartSlice';
import { useToast } from '@/context/ToastContext';
import type { Product } from '@/types/api';

const PILLARS = [
  {
    icon: Layers,
    title: 'Every hook, for real',
    body: 'useTransition guards the catalogue re-render. useDeferredValue lags the slow list. useSyncExternalStore subscribes to a store outside React. Not a counter in sight.',
  },
  {
    icon: Zap,
    title: 'Performance you can measure',
    body: 'A lab that renders live render-counts and timings, proving what memo, useMemo and windowing actually do — and where they do nothing at all.',
  },
  {
    icon: ShieldCheck,
    title: 'Auth done properly',
    body: 'In-memory access token, httpOnly refresh cookie, refresh-token rotation with reuse detection, and a single-flight refresh queue in the axios interceptor.',
  },
  {
    icon: Database,
    title: 'A real backend',
    body: 'Express + MySQL. Parameterised queries, transactional checkout with SELECT … FOR UPDATE, server-recomputed totals, indexed search.',
  },
] as const;

export function HomePage() {
  // The four highest-rated products, for the "featured" strip. Same hook the catalogue
  // uses — one code path, so a fix to the fetching logic fixes it everywhere.
  const { data, isLoading, isError } = useProducts({ sort: 'rating_desc', pageSize: 4 });

  const dispatch = useAppDispatch();
  const { toast } = useToast();

  /**
   * `useCallback` is doing real work here, and it is worth being precise about why —
   * this is the exact case people get wrong.
   *
   * `ProductCard` is wrapped in `React.memo`. Memo shallow-compares props, and a function
   * is compared BY REFERENCE. If this handler were written inline as
   * `onAddToCart={(p) => dispatch(addItem({ product: p }))}`, a brand-new function object
   * would be created on every render of HomePage — so the comparison would fail every
   * time, every card would re-render, and `memo` would be pure overhead: the cost of a
   * props comparison, bought for the benefit of nothing at all.
   *
   * `useCallback` with a stable dependency list keeps the reference identical across
   * renders, which is what lets memo actually bail out. Memo and useCallback are a PAIR —
   * neither is much use without the other, and that is the answer to the interview
   * question "when does React.memo not help?"
   */
  const handleAddToCart = useCallback(
    (product: Product) => {
      dispatch(addItem({ product }));
      dispatch(openCart());
      toast(`${product.title} added to cart`, 'success');
    },
    [dispatch, toast],
  );

  return (
    <>
      <section className="border-b border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
        <div className="mx-auto grid max-w-7xl gap-12 px-4 py-20 lg:grid-cols-2 lg:items-center lg:py-28">
          <div>
            <span className="inline-flex items-center gap-2 rounded-full bg-brand-50 px-3 py-1 text-sm font-medium text-brand-700 dark:bg-brand-900/40 dark:text-brand-300">
              <FlaskConical className="size-3.5" aria-hidden />
              React interview prep, built as a real app
            </span>

            <h1 className="mt-6 text-4xl font-bold tracking-tight text-balance sm:text-5xl lg:text-6xl">
              ShopSphere
            </h1>

            <p className="mt-5 max-w-lg text-lg text-slate-600 text-pretty dark:text-slate-400">
              A production-shaped e-commerce application that implements every React
              concept a 5+ year interview will reach for — and a Concepts Lab that
              explains, demonstrates and stress-tests each one.
            </p>

            <div className="mt-9 flex flex-wrap gap-3">
              <Link
                to="/products"
                className="inline-flex items-center gap-2 rounded-xl bg-brand-600 px-6 py-3 font-medium text-white shadow-sm transition hover:bg-brand-700"
              >
                <Boxes className="size-5" aria-hidden />
                Browse the catalogue
              </Link>
              <Link
                to="/concepts"
                className="inline-flex items-center gap-2 rounded-xl px-6 py-3 font-medium ring-1 ring-slate-300 transition hover:bg-slate-50 dark:ring-slate-700 dark:hover:bg-slate-800"
              >
                Open the Concepts Lab
                <ArrowRight className="size-4" aria-hidden />
              </Link>
            </div>
          </div>

          <dl className="grid gap-5 sm:grid-cols-2">
            {PILLARS.map(({ icon: Icon, title, body }) => (
              <div
                key={title}
                className="rounded-2xl border border-slate-200 bg-slate-50 p-6 dark:border-slate-800 dark:bg-slate-950"
              >
                <Icon className="size-6 text-brand-600" aria-hidden />
                <dt className="mt-4 font-semibold">{title}</dt>
                <dd className="mt-2 text-sm leading-relaxed text-slate-600 dark:text-slate-400">
                  {body}
                </dd>
              </div>
            ))}
          </dl>
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-4 py-16">
        <div className="flex items-end justify-between gap-4">
          <div>
            <h2 className="text-2xl font-semibold tracking-tight">Top rated</h2>
            <p className="mt-1 text-slate-600 dark:text-slate-400">
              Fetched with React Query — cached, deduplicated, and served instantly on
              your way back.
            </p>
          </div>
          <Link
            to="/products"
            className="hidden shrink-0 items-center gap-1.5 text-sm font-medium text-brand-600 hover:underline sm:inline-flex"
          >
            View all
            <ArrowRight className="size-4" aria-hidden />
          </Link>
        </div>

        <div className="mt-8 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
          {isLoading &&
            Array.from({ length: 4 }, (_, i) => <ProductCardSkeleton key={i} />)}

          {isError && (
            <p className="col-span-full rounded-xl bg-rose-50 p-6 text-rose-800 dark:bg-rose-950/50 dark:text-rose-200">
              Could not load products. Is the API running on port 4000?
            </p>
          )}

          {data?.items.map((product) => (
            <ProductCard key={product.id} product={product} onAddToCart={handleAddToCart} />
          ))}
        </div>
      </section>
    </>
  );
}
