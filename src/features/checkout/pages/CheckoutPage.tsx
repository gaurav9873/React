import { useEffect, useRef, useState } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { CheckCircle2, PackageX, ArrowLeft } from 'lucide-react';
import { Alert, Button, Card, Input, Select, Spinner } from '@/components/ui';
import { useAppDispatch, useAppSelector } from '@/store';
import { clearCart, selectCartLines, selectCartTotals } from '@/store/cartSlice';
import { useAuth } from '@/context/AuthContext';
import { useLocalStorage } from '@/hooks';
import { formatCurrency } from '@/lib/format';
import type { Address, Order } from '@/types/api';
import {
  addressSchema,
  emptyAddress,
  stateOptions,
  type AddressFormInput,
  type AddressFormValues,
} from '../schema/checkoutSchema';
import { useCheckout } from '../hooks/useCheckout';
import { CheckoutSteps, type CheckoutStep } from '../components/CheckoutSteps';
import { OrderSummary } from '../components/OrderSummary';

const DRAFT_KEY = 'shopsphere:checkout-address-draft';

export function CheckoutPage() {
  const lines = useAppSelector(selectCartLines);
  const totals = useAppSelector(selectCartTotals);
  const dispatch = useAppDispatch();
  const navigate = useNavigate();
  const location = useLocation();
  const { isAuthenticated, status } = useAuth();

  const [step, setStep] = useState<CheckoutStep>('address');
  const [address, setAddress] = useState<AddressFormValues | null>(null);
  const [placedOrder, setPlacedOrder] = useState<Order | null>(null);

  const checkout = useCheckout();

  /**
   * The in-progress address survives a refresh.
   *
   * Losing a half-typed address to an accidental reload is one of the cheapest, most
   * infuriating ways to lose a sale. This is the whole feature: read the draft as the
   * form's `defaultValues`, and write it back as the user types.
   *
   * Note what is NOT persisted: nothing sensitive. An address is fine in localStorage; a
   * card number, a CVV or a password never is — localStorage is plaintext, unencrypted,
   * origin-wide, and readable by any script that gets injected into the page.
   */
  const [draft, setDraft] = useLocalStorage<AddressFormInput>(DRAFT_KEY, emptyAddress);

  const {
    register,
    handleSubmit,
    watch,
    formState: { errors, isSubmitting, isValid },
  } = useForm<AddressFormInput, unknown, AddressFormValues>({
    resolver: zodResolver(addressSchema),
    // `defaultValues` is read ONCE, on mount. That is why the draft is loaded here rather
    // than pushed in with a useEffect + reset: an effect would mean rendering an empty
    // form and then repopulating it, which the user sees as a flash.
    defaultValues: draft,

    /**
     * VALIDATION MODE — the trade-off, since this is the question that gets asked.
     *
     *   mode: 'onChange'  — validates on every keystroke. Feels responsive on a PIN code,
     *                       and is actively hostile on an email: the user types "g" and is
     *                       immediately told "Enter a valid email address", then "ga",
     *                       still wrong, then "gav"… They are being scolded for the crime
     *                       of not having finished typing yet. It is also the most
     *                       expensive mode — a full schema parse per keystroke per field.
     *
     *   mode: 'onSubmit'  — the default, and the cheapest. But the user fills in eight
     *                       fields, hits submit, and only then discovers three of them are
     *                       wrong. Feedback arrives long after the mistake was made.
     *
     *   mode: 'onBlur'    — validate when the user LEAVES the field, i.e. when they have
     *                       declared themselves done with it. Feedback is per-field and
     *                       immediate, but never interrupts composition. This is the right
     *                       default for almost every form.
     *
     * `reValidateMode` then flips to 'onChange' once a field has already failed: at that
     * point the user is actively fixing a known error, and live feedback is help, not
     * nagging. onBlur-then-onChange is the combination that feels correct.
     */
    mode: 'onBlur',
    reValidateMode: 'onChange',

    // Default is true; stated explicitly because it is doing real accessibility work.
    // On a failed submit RHF focuses the first invalid field. Without it, a keyboard or
    // screen-reader user is left at the submit button with an error message somewhere
    // above them that they may never discover — and on a long form, possibly off-screen.
    // Moving focus to the problem is how you tell them *where* the problem is.
    shouldFocusError: true,
  });

  // Persisting the draft is a genuine side effect (writing to an external store), which is
  // exactly what useEffect is for. `watch(callback)` returns a subscription rather than
  // re-rendering the whole form on every keystroke — using `const values = watch()` here
  // would subscribe this component to every field and undo react-hook-form's entire
  // reason for existing.
  useEffect(() => {
    const subscription = watch((values) => setDraft(values as AddressFormInput));
    return () => subscription.unsubscribe();
  }, [watch, setDraft]);

  // Focus target for the server-side error region on the review step, so a failed
  // "Place order" does not leave the user staring at an unchanged screen.
  const errorRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (checkout.isError) errorRef.current?.focus();
  }, [checkout.isError]);

  /* ---------------------------------------------------------------- */
  /* Guards — rendered, not effect-driven                              */
  /* ---------------------------------------------------------------- */

  if (status === 'bootstrapping') {
    return (
      <div className="flex min-h-96 items-center justify-center">
        <Spinner />
      </div>
    );
  }

  if (!isAuthenticated) {
    // A <Navigate> during render, not a `useEffect(() => navigate(...))`. The effect
    // version renders the checkout form once — flashing protected content — before it
    // redirects. `state.from` is what lets the login page send the user back here.
    return <Navigate to="/login" replace state={{ from: location }} />;
  }

  // An empty cart at any step BEFORE confirmation is a dead end (a bookmarked /checkout,
  // or a Back into a completed order). At the confirmation step the cart is *supposed* to
  // be empty — we just cleared it — so the guard must not fire there.
  if (lines.length === 0 && step !== 'confirmation') {
    return <Navigate to="/cart" replace />;
  }

  /* ---------------------------------------------------------------- */
  /* Handlers                                                          */
  /* ---------------------------------------------------------------- */

  const onAddressSubmit = (values: AddressFormValues) => {
    setAddress(values);
    setStep('review');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const placeOrder = async () => {
    if (!address) return;

    try {
      /**
       * SECURITY: the client sends `{ productId, quantity }` and NOTHING ELSE.
       *
       * No unit price. No subtotal. No total. Not because we are being tidy — because
       * every byte in this request body is attacker-controlled. There is no such thing as
       * a "trusted client": the payload can be edited in devtools, replayed with curl, or
       * forged by a script that never loaded our JavaScript at all. If the server accepted
       * a `price` field, the price of any product would be whatever the buyer typed, and
       * the "validation" we did in the browser would be exactly as bypassable as the
       * `disabled` attribute on a button.
       *
       * So the server looks up each product id, reads the CURRENT price from its own
       * database, recomputes subtotal/shipping/tax/total, checks stock inside the same
       * transaction that decrements it, and snapshots those prices onto the order rows.
       * The numbers we rendered in `OrderSummary` were a UX affordance; the numbers on the
       * Order that comes back are the truth. Client-side validation is for UX; server-side
       * validation is for correctness. The same argument applies to the user id — we never
       * send it, the server takes it from the access token, or anyone could order for
       * anyone.
       */
      const order = await checkout.mutateAsync({
        items: lines.map((line) => ({
          productId: line.productId,
          quantity: line.quantity,
        })),
        shippingAddress: address satisfies Address,
      });

      setPlacedOrder(order);
      // Only NOW is the cart destroyed — after the server has confirmed the order exists.
      // Clearing it before or during the request means a 409 on stock leaves the user with
      // no cart AND no order.
      dispatch(clearCart());
      window.localStorage.removeItem(DRAFT_KEY);
      setStep('confirmation');
      window.scrollTo({ top: 0 });
    } catch {
      // Swallowed on purpose: `checkout.error` already holds the typed ApiError and the
      // UI below renders it. Re-throwing here would surface an unhandled rejection for an
      // error we are, in fact, handling.
    }
  };

  const outOfStock = checkout.error?.code === 'OUT_OF_STOCK';

  /* ---------------------------------------------------------------- */
  /* Render                                                            */
  /* ---------------------------------------------------------------- */

  return (
    <div className="mx-auto max-w-5xl px-4 py-8">
      <h1 className="text-2xl font-semibold text-slate-900 dark:text-slate-100">Checkout</h1>

      <div className="mt-6">
        <CheckoutSteps current={step} />
      </div>

      {step === 'confirmation' && placedOrder ? (
        <ConfirmationStep order={placedOrder} />
      ) : (
        <div className="mt-8 grid gap-8 lg:grid-cols-[1fr_360px]">
          <div>
            {step === 'address' && (
              <Card>
                <Card.Header>
                  <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                    Shipping address
                  </h2>
                </Card.Header>

                <Card.Body>
                  {/* noValidate turns OFF the browser's own bubble validation. Ours is
                      accessible, styled, and i18n-able; the native one is none of those,
                      and having both fight each other is worse than either alone. */}
                  <form onSubmit={handleSubmit(onAddressSubmit)} noValidate>
                    {/* The error SUMMARY. Field-level messages are invisible to someone
                        who cannot see the layout; a single live region that names every
                        problem at once is how a screen-reader user gets an overview
                        instead of tabbing the whole form to find the three bad fields. */}
                    {Object.keys(errors).length > 0 && (
                      <div role="alert" className="mb-4">
                        <Alert variant="error" title="Please fix the following">
                          <ul className="ml-4 list-disc space-y-1 text-sm">
                            {Object.entries(errors).map(([field, error]) => (
                              <li key={field}>{error?.message as string}</li>
                            ))}
                          </ul>
                        </Alert>
                      </div>
                    )}

                    <div className="grid gap-4 sm:grid-cols-2">
                      <div className="sm:col-span-2">
                        <Input
                          label="Full name"
                          autoComplete="name"
                          error={errors.fullName?.message}
                          // aria-invalid is what tells assistive tech the field is in an
                          // error state. A red border communicates that to sighted users
                          // only — and to nobody with a colour-vision deficiency.
                          aria-invalid={Boolean(errors.fullName)}
                          {...register('fullName')}
                        />
                      </div>

                      <div className="sm:col-span-2">
                        <Input
                          label="Address line 1"
                          hint="House / flat number and street"
                          // autoComplete tokens are not decoration — they are what lets a
                          // browser or password manager fill a 8-field address in one tap,
                          // and they are a WCAG 2.1 requirement (1.3.5 Identify Input Purpose).
                          autoComplete="address-line1"
                          error={errors.line1?.message}
                          aria-invalid={Boolean(errors.line1)}
                          {...register('line1')}
                        />
                      </div>

                      <div className="sm:col-span-2">
                        <Input
                          label="Address line 2 (optional)"
                          autoComplete="address-line2"
                          error={errors.line2?.message}
                          aria-invalid={Boolean(errors.line2)}
                          {...register('line2')}
                        />
                      </div>

                      <Input
                        label="City"
                        autoComplete="address-level2"
                        error={errors.city?.message}
                        aria-invalid={Boolean(errors.city)}
                        {...register('city')}
                      />

                      <Select
                        label="State"
                        placeholder="Select a state"
                        options={stateOptions}
                        error={errors.state?.message}
                        aria-invalid={Boolean(errors.state)}
                        {...register('state')}
                      />

                      <Input
                        label="PIN code"
                        inputMode="numeric"
                        autoComplete="postal-code"
                        error={errors.postalCode?.message}
                        aria-invalid={Boolean(errors.postalCode)}
                        {...register('postalCode')}
                      />

                      <Input
                        label="Country"
                        autoComplete="country-name"
                        error={errors.country?.message}
                        aria-invalid={Boolean(errors.country)}
                        {...register('country')}
                      />

                      <div className="sm:col-span-2">
                        <Input
                          label="Phone"
                          type="tel"
                          inputMode="numeric"
                          autoComplete="tel-national"
                          hint="For delivery updates only."
                          error={errors.phone?.message}
                          aria-invalid={Boolean(errors.phone)}
                          {...register('phone')}
                        />
                      </div>
                    </div>

                    <div className="mt-6 flex items-center justify-between gap-4">
                      <Button variant="ghost" onClick={() => navigate('/cart')} type="button">
                        Back to cart
                      </Button>
                      {/* Deliberately NOT `disabled={!isValid}`. A submit button that is
                          disabled until the form is perfect is an accessibility trap: it
                          is unfocusable, announces nothing, and gives the user no way to
                          ask "what is wrong?" — they just get a dead button. Let them
                          submit, then tell them precisely what to fix. We only disable
                          while a request is genuinely in flight, to stop double-submits. */}
                      <Button
                        type="submit"
                        variant="primary"
                        isLoading={isSubmitting}
                        disabled={isSubmitting}
                      >
                        Continue to review
                      </Button>
                    </div>

                    {/* Purely for screen readers: a quiet, non-interrupting hint of state. */}
                    <p className="sr-only" aria-live="polite">
                      {isValid ? 'All fields are valid.' : ''}
                    </p>
                  </form>
                </Card.Body>
              </Card>
            )}

            {step === 'review' && address && (
              <div className="space-y-4">
                {checkout.isError && (
                  <div
                    ref={errorRef}
                    tabIndex={-1}
                    role="alert"
                    // tabIndex={-1} makes this programmatically focusable but keeps it out
                    // of the tab order. That is the standard trick for moving focus to a
                    // message the user must read without adding a phantom tab stop.
                    className="outline-none"
                  >
                    <Alert
                      variant="error"
                      title={outOfStock ? 'An item just went out of stock' : 'We could not place your order'}
                    >
                      <p>{checkout.error?.message}</p>
                      {outOfStock && (
                        <p className="mt-2 text-sm">
                          Your cart has been left exactly as it was — nothing was charged.
                          Adjust the quantity in{' '}
                          <Link to="/cart" className="font-medium underline">
                            your cart
                          </Link>{' '}
                          and try again.
                        </p>
                      )}
                    </Alert>
                  </div>
                )}

                <Card>
                  <Card.Header>
                    <div className="flex items-center justify-between">
                      <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                        Delivering to
                      </h2>
                      <Button variant="ghost" size="sm" onClick={() => setStep('address')}>
                        Edit
                      </Button>
                    </div>
                  </Card.Header>
                  <Card.Body>
                    <address className="text-sm not-italic leading-relaxed text-slate-700 dark:text-slate-300">
                      <span className="font-medium text-slate-900 dark:text-slate-100">
                        {address.fullName}
                      </span>
                      <br />
                      {address.line1}
                      {address.line2 && (
                        <>
                          <br />
                          {address.line2}
                        </>
                      )}
                      <br />
                      {address.city}, {address.state} {address.postalCode}
                      <br />
                      {address.country}
                      <br />
                      <span className="text-slate-500 dark:text-slate-400">
                        Phone: {address.phone}
                      </span>
                    </address>
                  </Card.Body>
                </Card>

                <Card>
                  <Card.Header>
                    <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                      Items
                    </h2>
                  </Card.Header>
                  <Card.Body>
                    <ul className="divide-y divide-slate-200 dark:divide-slate-800">
                      {lines.map((line) => (
                        <li key={line.productId} className="flex items-center gap-4 py-3">
                          <img
                            src={line.imageUrl}
                            alt=""
                            width={56}
                            height={56}
                            className="size-14 rounded-md object-cover"
                          />
                          <div className="min-w-0 flex-1">
                            <p className="truncate text-sm font-medium text-slate-900 dark:text-slate-100">
                              {line.title}
                            </p>
                            <p className="text-xs text-slate-500 dark:text-slate-400">
                              Qty {line.quantity} &middot; {formatCurrency(line.price)} each
                            </p>
                          </div>
                          <p className="text-sm tabular-nums text-slate-900 dark:text-slate-100">
                            {formatCurrency(line.price * line.quantity)}
                          </p>
                        </li>
                      ))}
                    </ul>
                  </Card.Body>
                </Card>

                <div className="flex items-center justify-between gap-4">
                  <Button
                    variant="ghost"
                    onClick={() => setStep('address')}
                    leftIcon={<ArrowLeft className="size-4" aria-hidden="true" />}
                  >
                    Back
                  </Button>
                  <Button
                    variant="primary"
                    size="lg"
                    onClick={placeOrder}
                    isLoading={checkout.isPending}
                    disabled={checkout.isPending}
                  >
                    Place order &middot; {formatCurrency(totals.total)}
                  </Button>
                </div>
              </div>
            )}
          </div>

          <aside aria-label="Order summary">
            <OrderSummary lines={lines} totals={totals} />
          </aside>
        </div>
      )}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Confirmation                                                        */
/* ------------------------------------------------------------------ */

function ConfirmationStep({ order }: { order: Order }) {
  return (
    <div className="mx-auto mt-10 max-w-2xl">
      <Card>
        <Card.Body>
          <div className="flex flex-col items-center gap-4 py-6 text-center">
            <CheckCircle2
              className="size-12 text-emerald-500"
              aria-hidden="true"
            />
            {/* The heading carries the message; the icon is decoration. If the icon were
                the only thing saying "success", a screen-reader user would hear nothing. */}
            <h2 className="text-xl font-semibold text-slate-900 dark:text-slate-100">
              Order placed
            </h2>
            <p className="text-sm text-slate-600 dark:text-slate-400">
              Thank you. We&apos;ve emailed a receipt for order{' '}
              <span className="font-mono font-medium text-slate-900 dark:text-slate-100">
                {order.orderNumber}
              </span>
              .
            </p>

            <dl className="mt-2 w-full max-w-xs space-y-1 text-sm">
              <div className="flex justify-between">
                <dt className="text-slate-500 dark:text-slate-400">Total charged</dt>
                {/* This total came from the SERVER's Order, not from the Redux cart. It is
                    the only total in the app that is authoritative. */}
                <dd className="font-semibold tabular-nums text-slate-900 dark:text-slate-100">
                  {formatCurrency(order.total)}
                </dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-slate-500 dark:text-slate-400">Items</dt>
                <dd className="tabular-nums text-slate-900 dark:text-slate-100">
                  {order.items.reduce((sum, item) => sum + item.quantity, 0)}
                </dd>
              </div>
            </dl>

            <div className="mt-4 flex flex-wrap justify-center gap-3">
              <Link to={`/orders/${order.id}`}>
                <Button variant="primary">View order</Button>
              </Link>
              <Link to="/products">
                <Button variant="outline">Continue shopping</Button>
              </Link>
            </div>
          </div>
        </Card.Body>
      </Card>
    </div>
  );
}

/** Rendered when a stock failure leaves the review step with nothing to show. */
export function OutOfStockNotice({ message }: { message: string }) {
  return (
    <Alert variant="error" title="Out of stock">
      <span className="inline-flex items-center gap-2">
        <PackageX className="size-4" aria-hidden="true" />
        {message}
      </span>
    </Alert>
  );
}

export default CheckoutPage;
