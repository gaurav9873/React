import { Link, useNavigate } from 'react-router-dom';
import { ShoppingBag, ArrowRight } from 'lucide-react';
import { Button, Card, EmptyState, Breadcrumbs, Alert } from '@/components/ui';
import { useAppDispatch, useAppSelector } from '@/store';
import { clearCart, selectCartLines } from '@/store/cartSlice';
import { useAuth } from '@/context/AuthContext';
import { CartLineItem } from '../components/CartLineItem';
import { CartTotals } from '../components/CartTotals';

/**
 * The full-page cart. It renders the SAME `CartLineItem` as the drawer, and both read the
 * same Redux slice — so there is exactly one implementation of "change quantity" and no
 * chance of the drawer and the page disagreeing about what is in the cart. Duplicating
 * the line UI per surface is how carts end up with two subtly different remove buttons.
 */
export function CartPage() {
  const lines = useAppSelector(selectCartLines);
  const dispatch = useAppDispatch();
  const navigate = useNavigate();
  const { isAuthenticated } = useAuth();

  if (lines.length === 0) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-16">
        <EmptyState
          icon={<ShoppingBag className="size-8" aria-hidden="true" />}
          title="Your cart is empty"
          description="Nothing here yet. Find something worth buying."
          action={
            <Button variant="primary" onClick={() => navigate('/products')}>
              Continue shopping
            </Button>
          }
        />
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-6xl px-4 py-8">
      <Breadcrumbs items={[{ label: 'Home', to: '/' }, { label: 'Cart' }]} />

      <h1 className="mt-4 text-2xl font-semibold text-slate-900 dark:text-slate-100">
        Your cart
      </h1>

      <div className="mt-6 grid gap-8 lg:grid-cols-[1fr_360px]">
        <section aria-labelledby="cart-items-heading">
          <h2 id="cart-items-heading" className="sr-only">
            Items in your cart
          </h2>

          <ul className="divide-y divide-slate-200 border-y border-slate-200 dark:divide-slate-800 dark:border-slate-800">
            {lines.map((line) => (
              <CartLineItem key={line.productId} line={line} />
            ))}
          </ul>

          <div className="mt-4 flex justify-between">
            <Button variant="ghost" onClick={() => navigate('/products')}>
              Continue shopping
            </Button>
            <Button
              variant="ghost"
              onClick={() => dispatch(clearCart())}
              className="text-rose-600 hover:text-rose-700"
            >
              Clear cart
            </Button>
          </div>
        </section>

        {/* aside, not div: this is complementary content and lands in the landmark list. */}
        <aside aria-labelledby="order-summary-heading">
          <Card>
            <Card.Header>
              <h2
                id="order-summary-heading"
                className="text-base font-semibold text-slate-900 dark:text-slate-100"
              >
                Order summary
              </h2>
            </Card.Header>

            <Card.Body>
              <CartTotals detailed />
            </Card.Body>

            <Card.Footer>
              <div className="space-y-3">
                {!isAuthenticated && (
                  <Alert variant="info">
                    You&apos;ll be asked to sign in before placing the order.
                  </Alert>
                )}
                <Button
                  variant="primary"
                  size="lg"
                  fullWidth
                  onClick={() => navigate('/checkout')}
                  rightIcon={<ArrowRight className="size-4" aria-hidden="true" />}
                >
                  Proceed to checkout
                </Button>
                <p className="text-center text-xs text-slate-500 dark:text-slate-400">
                  Prices shown are an estimate. Your final total is confirmed by our
                  servers when the order is placed.{' '}
                  <Link to="/products" className="underline">
                    Keep browsing
                  </Link>
                </p>
              </div>
            </Card.Footer>
          </Card>
        </aside>
      </div>
    </div>
  );
}

export default CartPage;
