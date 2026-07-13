import { useCallback, useMemo } from 'react';
import { useToast } from '@/context/ToastContext';
import { useAppDispatch, useAppSelector } from '@/store';
import { addItem, openCart, selectCartLines } from '@/store/cartSlice';
import type { Product } from '@/types/api';

/**
 * The catalogue's write path, in one place.
 *
 * Two things here are load-bearing for the grid's performance, and neither is obvious:
 *
 * 1. `addToCart` IS WRAPPED IN useCallback, and it must be. It is passed to 60 memoised
 *    `ProductCard`s. A fresh function identity each render fails their shallow prop
 *    comparison and re-renders all 60 — `React.memo` on the child is worthless without
 *    a stable handler from the parent. The dependency array is `[dispatch, toast]`, both
 *    of which are stable for the lifetime of the app (Redux's dispatch never changes;
 *    ToastContext deliberately splits its dispatch into its own context for exactly this
 *    reason), so the identity is effectively permanent.
 *
 * 2. THE QUANTITY LOOKUP IS SELECTED ONCE, HERE, AND PASSED DOWN AS A PROP. The tempting
 *    alternative is for each card to call `useAppSelector(makeSelectLineFor(product.id))`
 *    itself — but that subscribes 60 components to the store, and `makeSelectLineFor`
 *    creates a NEW memoised selector on every render, so its memoisation never hits and
 *    every card recomputes on every dispatch anywhere in the app. Selecting the lines array
 *    once and deriving a map is one subscription and one pass.
 */
export function useAddToCart() {
  const dispatch = useAppDispatch();
  const { toast } = useToast();
  const lines = useAppSelector(selectCartLines);

  // Derived during render from the lines array — not stored in state, not synced by an
  // effect. `useMemo` keyed on `lines` means the O(n) pass runs only when the cart actually
  // changes, not on every keystroke in the search box.
  const cartQuantities = useMemo(
    () => Object.fromEntries(lines.map((line) => [line.productId, line.quantity])),
    [lines],
  );

  const addToCart = useCallback(
    (product: Product) => {
      dispatch(addItem({ product, quantity: 1 }));
      dispatch(openCart());
      toast(`${product.title} added to cart`, 'success');
    },
    [dispatch, toast],
  );

  return { addToCart, cartQuantities } as const;
}
