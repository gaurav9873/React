import { PackageSearch, RotateCcw } from 'lucide-react';
import { Alert, Button, EmptyState, ProductCardSkeleton } from '@/components/ui';
import { cn } from '@/lib/cn';
import type { Product } from '@/types/api';
import { ProductCard } from './ProductCard';

export interface ProductGridProps {
  products: readonly Product[];
  isLoading: boolean;
  isError: boolean;
  error?: Error | null;
  onRetry?: () => void;
  /** Stable handler — see the memo note in ProductCard. */
  onAddToCart: (product: Product) => void;
  /** productId -> quantity, selected once by the parent so the cards stay dumb. */
  cartQuantities?: Readonly<Record<number, number>>;
  /** True while React Query is serving the previous key's data. Dims, does not unmount. */
  isStale?: boolean;
  skeletonCount?: number;
  emptyAction?: React.ReactNode;
}

/**
 * Renders exactly four states, and never a fifth: LOADING, ERROR, EMPTY, SUCCESS.
 *
 * "Handle every state" sounds like box-ticking until you have shipped the alternative:
 * a grid that renders `data.map(...)` on `undefined` and white-screens, or one that shows
 * an eternal spinner because the error case was never wired up. Making the four states
 * explicit and mutually exclusive at the top of the component is what makes it impossible
 * to forget one.
 */
export function ProductGrid({
  products,
  isLoading,
  isError,
  error,
  onRetry,
  onAddToCart,
  cartQuantities,
  isStale = false,
  skeletonCount = 12,
  emptyAction,
}: ProductGridProps) {
  /* ---- ERROR --------------------------------------------------------- */
  if (isError) {
    return (
      <Alert variant="error" title="We couldn’t load these products">
        <p className="mb-3">
          {error?.message ?? 'Something went wrong while fetching the catalogue.'}
        </p>
        {onRetry && (
          <Button
            variant="outline"
            size="sm"
            onClick={onRetry}
            leftIcon={<RotateCcw aria-hidden="true" className="h-4 w-4" />}
          >
            Try again
          </Button>
        )}
      </Alert>
    );
  }

  /* ---- LOADING ------------------------------------------------------- */
  if (isLoading) {
    /**
     * SKELETONS, NOT A SPINNER — and the reasoning is not aesthetic.
     *
     * 1. PERCEIVED LATENCY. A spinner communicates "something is happening, somewhere,
     *    for an unknown duration". A skeleton communicates "twelve product cards are
     *    arriving, in this arrangement, imminently". The wait is identical in milliseconds
     *    and measurably shorter in the user's head, because the brain has already started
     *    parsing the layout instead of staring at a rotating arc.
     * 2. ZERO CLS. The skeleton occupies the EXACT box the real card will occupy, so the
     *    swap from skeleton to content shifts nothing. Swap a centred 32px spinner for a
     *    1,400px grid and the entire page below it lurches.
     *
     * The rule this follows: use a skeleton wherever the layout is KNOWN ahead of time; use
     * a spinner only where it genuinely is not (an inline button, an unbounded modal).
     */
    return (
      <div
        className={GRID_CLASS}
        // The live region below announces the count. This tree is purely visual filler and
        // would otherwise be read out as twelve empty articles.
        aria-hidden="true"
      >
        {Array.from({ length: skeletonCount }, (_, i) => (
          <ProductCardSkeleton key={i} />
        ))}
      </div>
    );
  }

  /* ---- EMPTY --------------------------------------------------------- */
  if (products.length === 0) {
    return (
      <EmptyState
        icon={<PackageSearch aria-hidden="true" className="h-8 w-8" />}
        title="No products match those filters"
        description="Try widening the price range, lowering the rating filter, or clearing your search."
        action={emptyAction}
      />
    );
  }

  /* ---- SUCCESS ------------------------------------------------------- */
  return (
    <div
      className={cn(
        GRID_CLASS,
        // Dim-in-place rather than unmount-and-skeleton. The user keeps their context, the
        // scroll position, and the layout; they just get a clear "this is last-known-good,
        // an update is on its way" signal. `pointer-events-none` stops them adding a
        // product to the cart from a grid that is one frame from being replaced.
        isStale && 'pointer-events-none opacity-60 transition-opacity duration-200',
      )}
    >
      {products.map((product) => (
        <ProductCard
          key={product.id}
          product={product}
          onAddToCart={onAddToCart}
          quantityInCart={cartQuantities?.[product.id] ?? 0}
        />
      ))}
    </div>
  );
}

const GRID_CLASS =
  'grid grid-cols-2 gap-4 sm:grid-cols-2 md:grid-cols-3 xl:grid-cols-4 2xl:grid-cols-5';
