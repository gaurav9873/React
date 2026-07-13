import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { PackageX, ShoppingCart, Truck } from 'lucide-react';
import {
  Alert,
  Badge,
  Breadcrumbs,
  Button,
  EmptyState,
  Price,
  QuantityStepper,
  Rating,
  Skeleton,
  SkeletonText,
  Tabs,
} from '@/components/ui';
import { useAppDispatch } from '@/store';
import { addItem, openCart } from '@/store/cartSlice';
import { useToast } from '@/context/ToastContext';
import { RatingSummary } from '@/features/reviews/components/RatingSummary';
import { ReviewForm } from '@/features/reviews/components/ReviewForm';
import { ReviewList } from '@/features/reviews/components/ReviewList';
import { useReviews } from '@/features/reviews/hooks/useReviews';
import { formatCurrency } from '@/lib/format';
import type { Product } from '@/types/api';
import { ProductCard } from '../components/ProductCard';
import { ProductGallery } from '../components/ProductGallery';
import { useAddToCart } from '../hooks/useAddToCart';
import { useCategories } from '../hooks/useCategories';
import { useProduct } from '../hooks/useProduct';
import { useRelatedProducts } from '../hooks/useRelatedProducts';

export function ProductDetailPage() {
  const { slug } = useParams<{ slug: string }>();
  const product = useProduct(slug);

  if (product.isPending) return <ProductDetailSkeleton />;

  if (product.isError) {
    const isNotFound = product.error.code === 'NOT_FOUND';
    return (
      <div className="mx-auto max-w-3xl px-4 py-16">
        {isNotFound ? (
          <EmptyState
            icon={<PackageX aria-hidden="true" className="h-8 w-8" />}
            title="We can’t find that product"
            description="It may have been removed, or the link might be wrong."
            action={
              <Link to="/products">
                <Button variant="primary">Back to the catalogue</Button>
              </Link>
            }
          />
        ) : (
          <Alert variant="error" title="Something went wrong">
            <p className="mb-3">{product.error.message}</p>
            <Button variant="outline" size="sm" onClick={() => void product.refetch()}>
              Try again
            </Button>
          </Alert>
        )}
      </div>
    );
  }

  // Remounting on `slug` change (rather than letting the same instance receive new data) is
  // the cleanest way to reset ALL of this subtree's local state at once — the selected
  // gallery image, the quantity, the active tab, the review page. The alternative is four
  // effects that each reset one thing and one of which someone will forget to add next year.
  // `key` is the idiomatic "this is a different thing now, start over" signal in React.
  return <ProductDetail key={product.data.slug} product={product.data} />;
}

/* ------------------------------------------------------------------ */

function ProductDetail({ product }: { product: Product }) {
  const dispatch = useAppDispatch();
  const { toast } = useToast();
  const { addToCart, cartQuantities } = useAddToCart();

  const [quantity, setQuantity] = useState(1);
  const [reviewPage, setReviewPage] = useState(1);

  const related = useRelatedProducts(product.id);
  const reviews = useReviews(product.id, reviewPage);

  // The Product payload carries `categoryId` + `categoryName` but not the category SLUG,
  // and the catalogue filters by slug. Rather than add a round-trip, we look it up in the
  // categories cache — which `useCategories` has almost certainly already populated (1-hour
  // staleTime, fetched by every catalogue visit), so this is free in practice. If it has
  // not, the crumb degrades to an unfiltered /products link instead of a broken one.
  const categories = useCategories();
  const categorySlug = categories.data?.find((c) => c.id === product.categoryId)?.slug;

  const outOfStock = product.stock <= 0;
  const lowStock = !outOfStock && product.stock <= 5;

  /**
   * A NOTE ON `useDeferredValue` — and why there is deliberately none on this page.
   *
   * It would be easy to sprinkle one here to look clever. It would be wrong. Deferring a
   * value only helps when a FAST-CHANGING input drives an EXPENSIVE re-render, and the user
   * would rather see a stale-but-instant version than wait. Nothing on this page fits:
   * every interaction (pick a thumbnail, bump the quantity, switch a tab) changes a small
   * amount of state and re-renders a handful of nodes in well under a frame. Deferring them
   * would add a render pass and a frame of lag to make already-instant interactions
   * *slower*.
   *
   * The catalogue page is where the shoe fits — a 60-card grid re-rendering on every
   * keystroke — and even there `useTransition` is the better tool, because we own the setter.
   * Knowing when NOT to reach for a hook is the more useful half of knowing the hook.
   */

  const handleAddToCart = () => {
    dispatch(addItem({ product, quantity }));
    dispatch(openCart());
    toast(`${quantity} × ${product.title} added to cart`, 'success');
  };

  const reviewItems = reviews.data?.items ?? [];

  return (
    <div className="mx-auto w-full max-w-7xl px-4 py-6 lg:px-8">
      <Breadcrumbs
        items={[
          { label: 'Home', to: '/' },
          { label: 'Products', to: '/products' },
          // Deep-links straight back into the catalogue with the filter pre-applied — which
          // only works because the catalogue reads its filters from the URL. That is the URL
          // -as-state decision paying a dividend somewhere it was never designed for.
          {
            label: product.categoryName,
            to: categorySlug ? `/products?category=${categorySlug}` : '/products',
          },
          // No `to` on the last crumb: you do not link to the page you are already on.
          { label: product.title },
        ]}
      />

      <div className="mt-6 grid grid-cols-1 gap-10 lg:grid-cols-2">
        <ProductGallery
          images={product.gallery.length > 0 ? product.gallery : [product.imageUrl]}
          title={product.title}
        />

        <div className="flex flex-col gap-4">
          <div>
            <p className="text-xs tracking-wide text-neutral-500 uppercase">
              {product.categoryName}
            </p>
            <h1 className="mt-1 text-2xl font-bold text-neutral-900 md:text-3xl dark:text-neutral-50">
              {product.title}
            </h1>
            <p className="mt-1 text-xs text-neutral-400">SKU {product.sku}</p>
          </div>

          <div className="flex items-center gap-3">
            <Rating value={product.ratingAvg} count={product.ratingCount} />
          </div>

          <Price value={product.price} compareAt={product.compareAtPrice} size="lg" />

          <div className="flex items-center gap-2">
            {outOfStock ? (
              <Badge variant="neutral">Out of stock</Badge>
            ) : lowStock ? (
              <Badge variant="warning">Only {product.stock} left</Badge>
            ) : (
              <Badge variant="success">In stock</Badge>
            )}
            <span className="inline-flex items-center gap-1 text-xs text-neutral-500">
              <Truck aria-hidden="true" className="h-3.5 w-3.5" />
              Free delivery over {formatCurrency(999)}
            </span>
          </div>

          {!outOfStock && (
            <div className="flex flex-wrap items-end gap-3 pt-2">
              <div>
                <span
                  id="qty-label"
                  className="mb-1 block text-sm font-medium text-neutral-700 dark:text-neutral-300"
                >
                  Quantity
                </span>
                {/* `max` is bound to live stock, so the user cannot construct an order the
                    server is guaranteed to reject at checkout. Stopping an impossible action
                    at the control beats explaining it in an error three screens later. */}
                <QuantityStepper
                  value={quantity}
                  min={1}
                  max={product.stock}
                  onChange={setQuantity}
                />
              </div>

              <Button
                variant="primary"
                size="lg"
                onClick={handleAddToCart}
                leftIcon={<ShoppingCart aria-hidden="true" className="h-5 w-5" />}
              >
                Add to cart
              </Button>
            </div>
          )}

          {cartQuantities[product.id] ? (
            <p className="text-sm text-neutral-500 dark:text-neutral-400">
              {cartQuantities[product.id]} already in your cart.
            </p>
          ) : null}
        </div>
      </div>

      {/* ---- Tabs ------------------------------------------------------ */}
      <div className="mt-12">
        <Tabs defaultValue="description">
          <Tabs.List>
            <Tabs.Tab value="description">Description</Tabs.Tab>
            <Tabs.Tab value="specs">Specifications</Tabs.Tab>
            <Tabs.Tab value="reviews">Reviews ({product.ratingCount})</Tabs.Tab>
          </Tabs.List>

          <Tabs.Panel value="description">
            <p className="max-w-3xl text-sm leading-relaxed whitespace-pre-line text-neutral-700 dark:text-neutral-300">
              {product.description}
            </p>
          </Tabs.Panel>

          <Tabs.Panel value="specs">
            {/* A real <dl>. A two-column grid of <div>s looks the same and tells a screen
                reader nothing about which value belongs to which label. */}
            <dl className="max-w-2xl divide-y divide-neutral-200 text-sm dark:divide-neutral-800">
              <SpecRow label="SKU" value={product.sku} />
              <SpecRow label="Category" value={product.categoryName} />
              <SpecRow label="Price" value={formatCurrency(product.price)} />
              <SpecRow label="Availability" value={`${product.stock} in stock`} />
              <SpecRow
                label="Rating"
                value={`${product.ratingAvg.toFixed(1)} / 5 from ${product.ratingCount} reviews`}
              />
            </dl>
          </Tabs.Panel>

          <Tabs.Panel value="reviews">
            <div className="grid grid-cols-1 gap-10 lg:grid-cols-[280px_1fr]">
              <div className="space-y-6">
                <RatingSummary
                  average={product.ratingAvg}
                  count={product.ratingCount}
                  sample={reviewItems}
                />
              </div>

              <div className="space-y-8">
                <ReviewForm productId={product.id} productTitle={product.title} />

                <ReviewList
                  reviews={reviewItems}
                  isLoading={reviews.isPending}
                  isError={reviews.isError}
                  error={reviews.error}
                  onRetry={() => void reviews.refetch()}
                  page={reviews.data?.meta.page ?? reviewPage}
                  totalPages={reviews.data?.meta.totalPages ?? 0}
                  onPageChange={setReviewPage}
                  isStale={reviews.isPlaceholderData}
                />
              </div>
            </div>
          </Tabs.Panel>
        </Tabs>
      </div>

      {/* ---- Related --------------------------------------------------- */}
      {/* A failed or empty recommendations rail renders NOTHING — no error, no empty state.
          It is a nice-to-have; announcing its failure would imply the page is broken when
          the product the user actually came for is right there and working perfectly. */}
      {related.data && related.data.length > 0 && (
        <section className="mt-16" aria-labelledby="related-heading">
          <h2
            id="related-heading"
            className="mb-4 text-lg font-semibold text-neutral-900 dark:text-neutral-100"
          >
            You may also like
          </h2>

          {/* A scroll-snap carousel built from CSS overflow, not a JS carousel library.
              It is keyboard-scrollable and touch-native for free, and it degrades to a plain
              scrolling row if the JS never loads. */}
          <ul className="flex snap-x snap-mandatory gap-4 overflow-x-auto pb-4">
            {related.data.map((item) => (
              <li key={item.id} className="w-56 shrink-0 snap-start">
                <ProductCard
                  product={item}
                  onAddToCart={addToCart}
                  quantityInCart={cartQuantities[item.id] ?? 0}
                />
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}

/* ------------------------------------------------------------------ */

function SpecRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex justify-between gap-4 py-2.5">
      <dt className="text-neutral-500 dark:text-neutral-400">{label}</dt>
      <dd className="font-medium text-neutral-900 dark:text-neutral-100">{value}</dd>
    </div>
  );
}

/** Mirrors the real layout's geometry exactly — the point of a skeleton is zero CLS. */
function ProductDetailSkeleton() {
  return (
    <div className="mx-auto w-full max-w-7xl px-4 py-6 lg:px-8">
      {/* The shimmer is meaningless noise to a screen reader — it would be read out as a
          dozen empty groups. Hide the filler and announce the ACTUAL state once, in words.
          The live region has to sit OUTSIDE the aria-hidden subtree or it is hidden too. */}
      <div aria-hidden="true">
        <Skeleton className="h-4 w-64" />
        <div className="mt-6 grid grid-cols-1 gap-10 lg:grid-cols-2">
          <Skeleton className="aspect-square w-full rounded-xl" />
          <div className="space-y-4">
            <Skeleton className="h-3 w-24" />
            <Skeleton className="h-9 w-3/4" />
            <Skeleton className="h-5 w-40" />
            <Skeleton className="h-8 w-32" />
            <SkeletonText lines={3} />
            <Skeleton className="h-12 w-48" />
          </div>
        </div>
      </div>

      <span role="status" className="sr-only">
        Loading product details
      </span>
    </div>
  );
}
