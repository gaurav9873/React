import { ShoppingCart } from 'lucide-react';
import { useAppDispatch, useAppSelector } from '@/store';
import { openCart, selectCartCount } from '@/store/cartSlice';

/**
 * The header cart badge — and the payoff of a memoized selector.
 *
 * This component subscribes to `selectCartCount` and NOTHING else. React-Redux runs the
 * selector after every dispatched action, compares the result to the previous one with
 * `Object.is`, and re-renders only on a change. Because `selectCartCount` returns a
 * NUMBER, that comparison is a value comparison:
 *
 *   - a dispatch in an unrelated slice (`ui/openModal`)      -> same number -> no render
 *   - a line's quantity object identity churning under Immer -> same number -> no render
 *   - the drawer opening/closing                             -> same number -> no render
 *   - actually adding an item                                -> new number  -> render
 *
 * Contrast with the naive `useAppSelector((s) => s.cart.lines)` and computing the count
 * in the component: that returns the array, which is a NEW reference on every cart
 * mutation, so the badge re-renders when a quantity changes even though the number it
 * displays did not. And the truly bad version — `useAppSelector((s) => ({ count: ... }))`
 * — returns a fresh object literal on every call, so `Object.is` is always false and the
 * badge re-renders on EVERY dispatch in the entire application. That is the "why is my
 * component re-rendering?" bug, and `createSelector` is the answer.
 */
export function CartBadge() {
  const count = useAppSelector(selectCartCount);
  const dispatch = useAppDispatch();

  return (
    <button
      type="button"
      onClick={() => dispatch(openCart())}
      className="relative inline-flex size-10 items-center justify-center rounded-lg text-slate-700 transition hover:bg-slate-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600 dark:text-slate-200 dark:hover:bg-slate-800"
      // The count belongs in the accessible name, not only in a visual bubble: a screen
      // reader user needs "Cart, 3 items", not "Cart" and an unread superscript.
      aria-label={count === 1 ? 'Cart, 1 item' : `Cart, ${count} items`}
    >
      <ShoppingCart className="size-5" aria-hidden="true" />
      {count > 0 && (
        <span
          aria-hidden="true"
          className="absolute -right-0.5 -top-0.5 inline-flex min-w-5 items-center justify-center rounded-full bg-indigo-600 px-1 text-[11px] font-semibold leading-5 text-white tabular-nums"
        >
          {count > 99 ? '99+' : count}
        </span>
      )}
    </button>
  );
}
