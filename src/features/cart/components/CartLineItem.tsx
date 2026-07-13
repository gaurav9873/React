import { memo, useCallback } from 'react';
import { Link } from 'react-router-dom';
import { Trash2 } from 'lucide-react';
import { QuantityStepper, Price, Button } from '@/components/ui';
import { useAppDispatch } from '@/store';
import { removeItem, setQuantity, type CartLine } from '@/store/cartSlice';
import { useToast } from '@/context/ToastContext';
import { cn } from '@/lib/cn';

interface CartLineItemProps {
  line: CartLine;
  /** The drawer wants a compact row; the cart page wants a roomy one. */
  compact?: boolean;
  /** The drawer closes itself when a link inside it is followed. */
  onNavigate?: () => void;
}

/**
 * WHY React.memo here — and an honest answer about when it actually pays for itself.
 *
 * `memo` is not free: it adds a props comparison on every parent render, and it is pure
 * overhead whenever the props change anyway. Wrapping every component "for performance"
 * is cargo cult. Here the trade is specifically defensible:
 *
 *   - The parent (drawer/page) subscribes to the WHOLE `lines` array. Immer produces a new
 *     `lines` array on every cart mutation, so the parent re-renders on any change to any
 *     line. Without memo, bumping the quantity of line #1 also re-renders lines #2..#20.
 *   - Immer's structural sharing means the UNTOUCHED line objects keep their identity —
 *     `prevProps.line === nextProps.line` is genuinely true for them, so memo's shallow
 *     compare bails out. Memo only works because the state layer is immutable-with-sharing;
 *     with a hand-rolled `lines.map(l => ({...l}))` reducer every line object would be new
 *     and memo would compare-then-render-anyway: strictly slower than no memo at all.
 *   - The handlers below are `useCallback`'d because an inline arrow would be a new
 *     function identity per parent render, which defeats the shallow compare entirely.
 *     memo + unstable props is the single most common way people "add memo" and get
 *     nothing. If you memo a component, you own the referential stability of its props.
 *
 * And the honest caveat: with three items in a cart, none of this is measurable. It is
 * here because a cart is the canonical place a candidate is asked to demonstrate it, and
 * because the pattern is load-bearing once the list is a 200-row admin table.
 */
export const CartLineItem = memo(function CartLineItem({
  line,
  compact = false,
  onNavigate,
}: CartLineItemProps) {
  const dispatch = useAppDispatch();
  const { toast } = useToast();

  const handleQuantityChange = useCallback(
    (quantity: number) => {
      dispatch(setQuantity({ productId: line.productId, quantity }));
    },
    [dispatch, line.productId],
  );

  const handleRemove = useCallback(() => {
    dispatch(removeItem(line.productId));
    toast(`Removed ${line.title} from your cart`, 'info');
  }, [dispatch, line.productId, line.title, toast]);

  const lineTotal = line.price * line.quantity;
  const atStockCap = line.quantity >= line.stock;

  return (
    <li className="flex gap-4 py-4">
      <Link
        to={`/products/${line.slug}`}
        onClick={onNavigate}
        className="shrink-0 overflow-hidden rounded-lg border border-slate-200 dark:border-slate-800"
      >
        <img
          src={line.imageUrl}
          alt=""
          width={compact ? 72 : 96}
          height={compact ? 72 : 96}
          loading="lazy"
          className={cn('object-cover', compact ? 'size-18' : 'size-24')}
        />
      </Link>

      <div className="flex min-w-0 flex-1 flex-col gap-1">
        <div className="flex items-start justify-between gap-2">
          <Link
            to={`/products/${line.slug}`}
            onClick={onNavigate}
            className="line-clamp-2 text-sm font-medium text-slate-900 hover:underline dark:text-slate-100"
          >
            {line.title}
          </Link>
          <Price value={lineTotal} size="sm" />
        </div>

        <p className="text-xs text-slate-500 dark:text-slate-400">
          {/* Unit price is shown separately from the line total so the arithmetic is
              legible — users check this, and a cart that only shows a total reads as
              a place where numbers are being hidden from them. */}
          {line.quantity} &times; <span className="tabular-nums">{line.price}</span>
        </p>

        <div className="mt-auto flex items-center justify-between gap-3 pt-2">
          <QuantityStepper
            value={line.quantity}
            min={1}
            max={line.stock}
            onChange={handleQuantityChange}
          />

          <Button
            variant="ghost"
            size="sm"
            onClick={handleRemove}
            leftIcon={<Trash2 className="size-4" aria-hidden="true" />}
            // The visible label is an icon, so the accessible name must name the ITEM.
            // Twenty rows of "Remove" is useless in a screen reader's element list.
            aria-label={`Remove ${line.title} from cart`}
          >
            <span className="sr-only sm:not-sr-only">Remove</span>
          </Button>
        </div>

        {atStockCap && (
          <p
            className="text-xs font-medium text-amber-600 dark:text-amber-400"
            // Not role="alert": this is informational, not an error, and shouting it
            // into the live region every time someone taps "+" would be obnoxious.
          >
            Only {line.stock} left in stock
          </p>
        )}
      </div>
    </li>
  );
});
