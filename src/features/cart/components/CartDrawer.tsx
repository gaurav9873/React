import { useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { ShoppingBag } from 'lucide-react';
import { Drawer, Button, EmptyState } from '@/components/ui';
import { useAppDispatch, useAppSelector } from '@/store';
import { closeCart, selectCartIsOpen, selectCartLines } from '@/store/cartSlice';
import { CartLineItem } from './CartLineItem';
import { CartTotals } from './CartTotals';

/**
 * The cart drawer is mounted ONCE, at the app shell level, and driven entirely by store
 * state (`selectCartIsOpen`). That is the whole reason `isOpen` lives in the cart slice
 * rather than in a `useState` in the header: a product card deep in the tree can open the
 * drawer with `dispatch(addItem(...)); dispatch(openCart())` without the header, the
 * drawer and the card needing to share a common ancestor that owns the boolean. The
 * alternative — lifting the state up — ends with the boolean at the root and prop-drilled
 * six levels down to every "Add to cart" button in the app.
 */
export function CartDrawer() {
  const isOpen = useAppSelector(selectCartIsOpen);
  const lines = useAppSelector(selectCartLines);
  const dispatch = useAppDispatch();
  const navigate = useNavigate();

  const close = useCallback(() => dispatch(closeCart()), [dispatch]);

  const goToCheckout = useCallback(() => {
    // Close FIRST, then navigate. Navigating with the drawer still open leaves a modal
    // overlay (and its focus trap, and the scroll lock) on top of the page you just
    // landed on — a bug that only shows up once the drawer stops unmounting on route
    // change, which is exactly what happens when it lives in the app shell.
    close();
    navigate('/checkout');
  }, [close, navigate]);

  return (
    <Drawer isOpen={isOpen} onClose={close} side="right" title="Your cart">
      {lines.length === 0 ? (
        <div className="flex h-full items-center">
          <EmptyState
            icon={<ShoppingBag className="size-8" aria-hidden="true" />}
            title="Your cart is empty"
            description="Browse the catalogue and add something you like."
            action={
              <Button
                variant="primary"
                onClick={() => {
                  close();
                  navigate('/products');
                }}
              >
                Start shopping
              </Button>
            }
          />
        </div>
      ) : (
        <div className="flex h-full flex-col">
          <ul className="flex-1 divide-y divide-slate-200 overflow-y-auto dark:divide-slate-800">
            {lines.map((line) => (
              // Keyed by productId, never by array index. An index key makes React reuse
              // the wrong DOM node when a line is removed from the middle — the removed
              // row's <img> and the stepper's internal state visibly bleed onto its
              // neighbour. The product id is the stable identity of a cart line.
              <CartLineItem
                key={line.productId}
                line={line}
                compact
                onNavigate={close}
              />
            ))}
          </ul>

          <div className="space-y-4 border-t border-slate-200 pt-4 dark:border-slate-800">
            <CartTotals />
            <Button variant="primary" size="lg" fullWidth onClick={goToCheckout}>
              Checkout
            </Button>
            <Button variant="ghost" fullWidth onClick={close}>
              Continue shopping
            </Button>
          </div>
        </div>
      )}
    </Drawer>
  );
}
