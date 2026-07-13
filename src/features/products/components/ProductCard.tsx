import { memo } from 'react';
import { Link } from 'react-router-dom';
import { ShoppingCart } from 'lucide-react';
import { Badge, Button, Price, Rating } from '@/components/ui';
import { cn } from '@/lib/cn';
import { formatDiscount } from '@/lib/format';
import type { Product } from '@/types/api';

export interface ProductCardProps {
  product: Product;
  /**
   * MUST be referentially stable across the parent's renders (a `useCallback`, or a
   * module-level function). See the memo note at the bottom of this file — an inline arrow
   * here silently turns `React.memo` into pure overhead.
   */
  onAddToCart: (product: Product) => void;
  /** Rendered by the parent's cart selector — shown as "N in cart" on the button. */
  quantityInCart?: number;
}

const LOW_STOCK_THRESHOLD = 5;

function ProductCardImpl({ product, onAddToCart, quantityInCart = 0 }: ProductCardProps) {
  const outOfStock = product.stock <= 0;
  const lowStock = !outOfStock && product.stock <= LOW_STOCK_THRESHOLD;
  const discount = formatDiscount(product.price, product.compareAtPrice);

  // `<article>` maps to the ARIA `article` role, which a screen reader exposes as a
  // navigable landmark — but an unnamed one is announced simply as "article", sixty times
  // over. Pointing `aria-labelledby` at the card's own <h3> gives each one the product's
  // name, so the user can jump between cards and actually know where they are.
  const titleId = `product-card-title-${product.id}`;

  return (
    <article
      aria-labelledby={titleId}
      className={cn(
        'group flex h-full flex-col overflow-hidden rounded-xl border border-neutral-200',
        'bg-white transition-shadow hover:shadow-lg dark:border-neutral-800 dark:bg-neutral-900',
      )}
    >
      <Link
        to={`/products/${product.slug}`}
        // The whole card links to the product, but the ADD button inside it does not — so
        // the link cannot wrap the button (nested interactive elements are invalid HTML and
        // a screen-reader trap). Only the media + title are inside the anchor.
        className="focus-visible:ring-brand-500 block focus-visible:ring-2 focus-visible:outline-none"
      >
        {/*
          CUMULATIVE LAYOUT SHIFT (a Core Web Vital, and free marks in an interview).
          An <img> with no intrinsic size occupies ZERO height until the bytes arrive, then
          suddenly claims 300px and shoves every card below it down the page. The user, who
          was mid-tap, taps the wrong thing. That jump is CLS.

          The fix is to reserve the box BEFORE the image loads. `aspect-square` on the
          wrapper plus explicit width/height on the <img> gives the browser the aspect ratio
          up front, so it lays out the final geometry on the first pass and the image simply
          paints into a hole that is already the right shape. Zero shift.

          `loading="lazy"` keeps the 40 cards below the fold from competing for bandwidth
          with the 8 that are actually visible. `decoding="async"` keeps image decode off
          the critical path so a heavy JPEG cannot block the main thread mid-scroll.
        */}
        <div className="relative aspect-square overflow-hidden bg-neutral-100 dark:bg-neutral-800">
          <img
            src={product.imageUrl}
            // Real alt text. Not "product image", not "" — a blind user shopping for a
            // lamp needs the same information a sighted user gets from the photo, which is
            // "what is this thing". The title plus the category is the honest answer here;
            // decorative chrome elsewhere in this file is correctly aria-hidden instead.
            alt={`${product.title} — ${product.categoryName}`}
            width={400}
            height={400}
            loading="lazy"
            decoding="async"
            className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
          />

          {discount > 0 && (
            <span className="absolute top-2 left-2">
              <Badge variant="danger">-{discount}%</Badge>
            </span>
          )}

          {(outOfStock || lowStock) && (
            <span className="absolute top-2 right-2">
              <Badge variant={outOfStock ? 'neutral' : 'warning'}>
                {outOfStock ? 'Out of stock' : `Only ${product.stock} left`}
              </Badge>
            </span>
          )}
        </div>
      </Link>

      <div className="flex flex-1 flex-col gap-2 p-4">
        <p className="text-xs tracking-wide text-neutral-500 uppercase dark:text-neutral-400">
          {product.categoryName}
        </p>

        <h3
          id={titleId}
          className="line-clamp-2 text-sm font-medium text-neutral-900 dark:text-neutral-100"
        >
          <Link to={`/products/${product.slug}`} className="hover:underline">
            {product.title}
          </Link>
        </h3>

        <Rating value={product.ratingAvg} count={product.ratingCount} size="sm" />

        {/* `mt-auto` pins price + button to the bottom so cards with one-line and two-line
            titles still align their CTAs across the grid row. */}
        <div className="mt-auto flex flex-col gap-3 pt-2">
          <Price value={product.price} compareAt={product.compareAtPrice} />

          <Button
            variant="primary"
            size="sm"
            fullWidth
            disabled={outOfStock}
            leftIcon={<ShoppingCart aria-hidden="true" className="h-4 w-4" />}
            onClick={() => onAddToCart(product)}
            // The visible label is "Add to cart" on 60 identical buttons. A screen-reader
            // user tabbing the grid hears "Add to cart, button" sixty times with no way to
            // tell them apart, so the accessible name names the product.
            aria-label={
              outOfStock
                ? `${product.title} is out of stock`
                : `Add ${product.title} to cart`
            }
          >
            {outOfStock
              ? 'Out of stock'
              : quantityInCart > 0
                ? `In cart (${quantityInCart})`
                : 'Add to cart'}
          </Button>
        </div>
      </div>
    </article>
  );
}

/**
 * ============================================================================
 * WHY React.memo HERE — and the honest caveats.
 * ============================================================================
 *
 * `memo` makes React skip re-rendering this component when its props are shallow-equal to
 * last render's. On a 60-card grid where the parent re-renders on every keystroke, that is
 * 60 skipped subtree renders per character — a real, measurable win.
 *
 * BUT IT ONLY WORKS BECAUSE OF WHAT THE PARENT DOES, and that is the whole lesson:
 *
 *  - `product` is a stable object reference straight out of the React Query cache. Map over
 *    the same `data.items` twice and you get the SAME objects, so `Object.is` holds. If the
 *    parent did `products.map(p => ({ ...p, foo: 1 }))` in its render body, every product
 *    prop would be a fresh object and memo would never once bail out.
 *  - `onAddToCart` is a `useCallback` in the parent. Write `onAddToCart={() => add(p)}`
 *    inline instead and you create a brand-new function identity on every parent render.
 *    Shallow-equal fails on the first prop it checks, memo re-renders anyway, and you have
 *    bought yourself a props comparison per card per render for exactly zero benefit — the
 *    memoised component is now strictly SLOWER than the un-memoised one. This is the single
 *    most common way memo is silently defeated in real codebases, and it is why the two
 *    (`memo` on the child, `useCallback` on the handler) are a package deal: neither one is
 *    worth anything alone.
 *
 * TWO MORE THINGS `memo` IS NOT:
 *  - It is NOT free. Every render costs a shallow comparison of every prop. On a small,
 *    cheap, rarely-re-rendered component that comparison is more expensive than the render
 *    it is trying to avoid. Reach for memo when you have measured a real cost — a long
 *    list, an expensive subtree — not reflexively on every component.
 *  - It does NOT stop a re-render caused by the component's own state or by a context it
 *    consumes. `memo` only intercepts renders that come from the PARENT. If this card held
 *    a `useState` hover flag, setting it would re-render regardless, and if it called
 *    `useCart()` it would re-render on every cart change no matter what memo says. That is
 *    why the cart quantity arrives as a PROP (selected once by the parent) instead of each
 *    card subscribing to the store itself.
 *
 * (React Compiler, once enabled, memoises this automatically and the explicit `memo` +
 * `useCallback` pair becomes redundant. Until then, this is the manual equivalent.)
 */
export const ProductCard = memo(ProductCardImpl);
ProductCard.displayName = 'ProductCard';
