import { useActionState, useOptimistic, useRef, useState } from 'react';
import { useFormStatus } from 'react-dom';
import { Heart, Mail } from 'lucide-react';
import { Alert, Badge, Button, Spinner } from '@/components/ui';
import { DemoPanel, DemoSection, SplitView, Takeaway } from '../_shared/DemoShell';
import { SMALL_CATALOGUE } from '../_shared/demoData';

/* ================================================================== */
/* useOptimistic — an optimistic "add to wishlist"                     */
/* ================================================================== */

/** Pretend network. Slow enough to see, and fails on demand so the rollback is visible. */
function saveToWishlist(id: number, shouldFail: boolean): Promise<number> {
  return new Promise((resolve, reject) => {
    setTimeout(() => {
      if (shouldFail) reject(new Error('Wishlist service unavailable (503)'));
      else resolve(id);
    }, 1200);
  });
}

/**
 * ============================================================================
 *  useOptimistic (React 19)
 * ============================================================================
 *
 * The problem: the user taps the heart, and then stares at nothing for 1.2 seconds while the
 * request is in flight. A spinner is honest but slow-feeling; the app feels laggy even though it
 * is working perfectly.
 *
 * The optimistic answer: show the heart as filled IMMEDIATELY — assume it will succeed, because
 * it almost always does — and quietly reconcile when the server replies. If it fails, roll back.
 *
 * `useOptimistic(realState, reducer)` gives you:
 *   - an OPTIMISTIC value to render, and
 *   - a setter that applies a temporary update on top of the real state.
 *
 * THE PART THAT MAKES IT MORE THAN A useState: the optimistic value is AUTOMATICALLY DISCARDED
 * when the surrounding transition/action finishes. You do not roll back by hand. If the action
 * throws, React simply drops the optimistic layer and the real state — which never changed —
 * reappears. Rollback for free, and no "undo my optimistic update" code path to get wrong.
 *
 * ⚠️  CONSTRAINT: the setter can only be called from inside a TRANSITION (a form action, or an
 *     explicit `startTransition`). Call it from a bare onClick and React throws
 *     "An optimistic state update occurred outside a transition or action". That is not a
 *     nuisance — it is what ties the optimistic value's lifetime to the async work.
 *
 * ⚠️  WHEN NOT TO BE OPTIMISTIC: when being wrong is expensive or embarrassing. "Payment
 *     accepted", "Order placed", "Message sent to 4,000 customers" — do not optimistically render
 *     those. Optimism is for actions that are cheap to undo and almost never fail: likes,
 *     wishlist toggles, reordering a list, marking as read.
 */
function WishlistDemo() {
  const [wishlist, setWishlist] = useState<number[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [shouldFail, setShouldFail] = useState(false);

  // `wishlist` is the REAL state (the server's view). `optimisticWishlist` is what we render.
  const [optimisticWishlist, addOptimistic] = useOptimistic(
    wishlist,
    (current: number[], productId: number) =>
      current.includes(productId)
        ? current.filter((id) => id !== productId)
        : [...current, productId],
  );

  /**
   * A form ACTION, not an onClick. `<form action={fn}>` is React 19's way of running an async
   * function inside a transition automatically — which is exactly the context `addOptimistic`
   * requires. (The alternative is `startTransition(async () => …)` from an onClick.)
   */
  const toggle = async (formData: FormData) => {
    const productId = Number(formData.get('productId'));
    setError(null);

    // 1. Optimistically flip it. The UI updates on THIS frame.
    addOptimistic(productId);

    try {
      // 2. Do the real work.
      await saveToWishlist(productId, shouldFail);

      // 3. Commit to real state. The optimistic layer is dropped and this takes over seamlessly.
      setWishlist((current) =>
        current.includes(productId)
          ? current.filter((id) => id !== productId)
          : [...current, productId],
      );
    } catch (caught) {
      // 4. Do NOTHING to roll back. The action ends, React discards the optimistic layer, and the
      //    unchanged real state reappears. The heart un-fills by itself.
      setError(caught instanceof Error ? caught.message : 'Something went wrong');
    }
  };

  return (
    <DemoPanel
      title="useOptimistic — instant hearts, automatic rollback"
      footer="Tick “make it fail” and press a heart: it fills instantly, then un-fills on its own when the action rejects. There is no rollback code."
    >
      <label className="mb-3 flex cursor-pointer items-center gap-2 text-xs text-slate-700 dark:text-slate-300">
        <input
          type="checkbox"
          checked={shouldFail}
          onChange={(event) => setShouldFail(event.target.checked)}
          className="size-4 rounded border-slate-300 dark:border-slate-700"
        />
        Make the request fail (503)
      </label>

      <ul className="space-y-1">
        {SMALL_CATALOGUE.slice(0, 4).map((product) => {
          const isOptimistic = optimisticWishlist.includes(product.id);
          const isReal = wishlist.includes(product.id);
          // The value is "in flight" when the optimistic view and the real state disagree.
          const pending = isOptimistic !== isReal;

          return (
            <li
              key={product.id}
              className="flex items-center justify-between gap-2 rounded-lg bg-slate-50 px-3 py-1.5 text-xs dark:bg-slate-950/50"
            >
              <span className="truncate text-slate-800 dark:text-slate-200">{product.title}</span>

              <form action={toggle} className="flex shrink-0 items-center gap-2">
                <input type="hidden" name="productId" value={product.id} />
                {pending ? (
                  <Badge variant="warning" size="sm">
                    saving…
                  </Badge>
                ) : null}
                <button
                  type="submit"
                  aria-pressed={isOptimistic}
                  aria-label={`${isOptimistic ? 'Remove' : 'Add'} ${product.title} ${isOptimistic ? 'from' : 'to'} wishlist`}
                  className="rounded-full p-1 transition-colors hover:bg-slate-200 dark:hover:bg-slate-800"
                >
                  <Heart
                    aria-hidden="true"
                    className={`size-4 transition-colors ${
                      isOptimistic ? 'fill-red-500 text-red-500' : 'text-slate-400'
                    }`}
                  />
                </button>
              </form>
            </li>
          );
        })}
      </ul>

      {error ? (
        <Alert variant="error" className="mt-3" title="Rolled back automatically">
          <p className="text-xs">{error}</p>
        </Alert>
      ) : null}

      <p className="mt-2 text-[0.6875rem] text-slate-500">
        Real (server) state: [{wishlist.join(', ') || '—'}] · Optimistic (rendered): [
        {optimisticWishlist.join(', ') || '—'}]
      </p>
    </DemoPanel>
  );
}

/* ================================================================== */
/* useActionState + useFormStatus — newsletter signup                  */
/* ================================================================== */

interface SignupState {
  status: 'idle' | 'success' | 'error';
  message: string;
  /** Echoed back so the field is not cleared on a validation failure. */
  email: string;
}

const INITIAL_SIGNUP: SignupState = { status: 'idle', message: '', email: '' };

/**
 * ============================================================================
 *  useActionState (React 19) — the form state machine, done for you
 * ============================================================================
 *
 * Before React 19, every form in every codebase contained the same four pieces of state:
 *
 *     const [isSubmitting, setIsSubmitting] = useState(false);
 *     const [error, setError] = useState(null);
 *     const [success, setSuccess] = useState(false);
 *     const [values, setValues] = useState({});
 *
 * …plus a try/catch/finally in the submit handler that nobody ever got quite right (the `finally`
 * that resets `isSubmitting` even when the component has unmounted; the error that must be
 * cleared on the NEXT submit but not on re-render; the double-submit that fires because the
 * button was not disabled fast enough).
 *
 * `useActionState(action, initialState)` collapses that into:
 *   - `state`    — whatever your action RETURNED last time. It is a reducer whose "action" is a
 *                  form submission and whose async work is allowed.
 *   - `formAction` — pass it straight to `<form action={…}>`.
 *   - `isPending` — React tracks it, and it is impossible to get wrong.
 *
 * And because the action runs inside a transition, React automatically prevents the double submit
 * and keeps the UI responsive.
 *
 * PROGRESSIVE ENHANCEMENT: the action receives a `FormData`, not a synthetic event. That is
 * deliberate — with a server framework, the same form works with JavaScript disabled, because the
 * browser can post the FormData natively. It is a React 19 design goal, not an accident of the API.
 */
async function signupAction(_previous: SignupState, formData: FormData): Promise<SignupState> {
  const email = String(formData.get('email') ?? '').trim();

  // Validation. Returning a state object is how the action reports failure — no throwing, no
  // setError, no finally block.
  if (!email) {
    return { status: 'error', message: 'Enter an email address.', email };
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return { status: 'error', message: 'That does not look like a valid email address.', email };
  }

  await new Promise((resolve) => setTimeout(resolve, 1200));

  if (email.endsWith('@example.com')) {
    return {
      status: 'error',
      message: 'example.com addresses are blocked. Try any other domain.',
      email,
    };
  }

  return { status: 'success', message: `Subscribed ${email} to the newsletter.`, email: '' };
}

/**
 * `useFormStatus` reads the pending state of the NEAREST PARENT <form>.
 *
 * The catch that trips everybody up: it must be called from a component that is a CHILD of the
 * form — not from the component that RENDERS the form. It reads from context that <form> provides,
 * and a component cannot read the context it is itself providing. So `SubmitButton` is a separate
 * component. That is not boilerplate; it is the mechanism.
 *
 * The payoff: a submit button that knows it is submitting without a single prop being passed to
 * it. Drop it into any form, anywhere, and it just works.
 */
function SubmitButton() {
  const { pending } = useFormStatus();

  return (
    <Button type="submit" size="sm" isLoading={pending} disabled={pending}>
      {pending ? 'Subscribing…' : 'Subscribe'}
    </Button>
  );
}

/** Also inside the form, so it too can read the status. */
function PendingHint() {
  const { pending, data } = useFormStatus();
  if (!pending) return null;

  return (
    <p className="flex items-center gap-1.5 text-xs text-slate-500">
      <Spinner size="sm" />
      Sending {String(data?.get('email') ?? '')}…
    </p>
  );
}

function NewsletterDemo() {
  const [state, formAction, isPending] = useActionState(signupAction, INITIAL_SIGNUP);
  const formRef = useRef<HTMLFormElement>(null);

  return (
    <DemoPanel
      title="useActionState + useFormStatus — the whole form state machine"
      footer="No isSubmitting useState. No try/catch/finally. No manual double-submit guard. Try an empty field, then someone@example.com, then a real address."
    >
      <form ref={formRef} action={formAction} className="space-y-2">
        <label
          htmlFor="newsletter-email"
          className="block text-xs font-medium text-slate-700 dark:text-slate-300"
        >
          <Mail aria-hidden="true" className="mr-1 inline size-3.5" />
          Newsletter
        </label>

        <div className="flex gap-2">
          <input
            id="newsletter-email"
            name="email"
            type="email"
            // The action echoes the email back on failure, so a validation error does not wipe
            // what the user typed. `defaultValue` (not `value`) keeps the field uncontrolled —
            // React 19 forms are FormData-driven, and there is no need for a controlled input here.
            defaultValue={state.email}
            key={state.status + state.email}
            placeholder="you@shop.com"
            aria-invalid={state.status === 'error'}
            aria-describedby={state.message ? 'newsletter-msg' : undefined}
            disabled={isPending}
            className="flex-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-sm disabled:opacity-60 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
          />
          {/* Must be a CHILD of the form to read useFormStatus. */}
          <SubmitButton />
        </div>

        <PendingHint />
      </form>

      {state.message ? (
        <div id="newsletter-msg" className="mt-3">
          <Alert
            variant={state.status === 'success' ? 'success' : 'error'}
            title={state.status === 'success' ? 'Subscribed' : 'Could not subscribe'}
          >
            <p className="text-xs">{state.message}</p>
          </Alert>
        </div>
      ) : null}

      <p className="mt-2 text-[0.6875rem] text-slate-500">
        <code className="font-mono">isPending</code> from useActionState:{' '}
        <strong>{String(isPending)}</strong> — tracked by React, impossible to desynchronise.
      </p>
    </DemoPanel>
  );
}

/* ================================================================== */

export function React19HooksShowcase() {
  return (
    <div className="space-y-8">
      <DemoSection
        title="useOptimistic · useActionState · useFormStatus"
        description="React 19's actions model. All three exist to delete state you used to have to manage by hand."
      >
        <SplitView>
          <WishlistDemo />
          <NewsletterDemo />
        </SplitView>
      </DemoSection>

      <Takeaway title="What these three actually replace">
        <p>
          <strong>useActionState</strong> deletes the four <code>useState</code>s every form used to
          carry (<code>isSubmitting</code>, <code>error</code>, <code>success</code>,{' '}
          <code>values</code>) and the try/catch/finally nobody got right. Your action returns the
          next state; React owns the pending flag.
        </p>
        <p>
          <strong>useFormStatus</strong> deletes the <code>isSubmitting</code> prop you used to
          thread down to the submit button. It must be called from a component{' '}
          <em>inside</em> the form — it reads the context that <code>&lt;form&gt;</code> provides,
          and a component cannot read the context it is itself providing.
        </p>
        <p>
          <strong>useOptimistic</strong> deletes the rollback code. The optimistic layer is
          discarded automatically when the action ends — succeed or fail — so there is no “undo my
          optimistic update” path to get wrong.
        </p>
      </Takeaway>

      <Takeaway variant="warning" title="Do not be optimistic about things that matter">
        <p>
          Optimistic UI is for actions that are <strong>cheap to undo and almost never fail</strong>
          : likes, wishlist toggles, marking as read, reordering a list. The user shrugs if it
          flickers back.
        </p>
        <p>
          Never render “Payment accepted”, “Order placed” or “Email sent to 4,000 customers”
          optimistically. Being wrong there is not a flicker — it is a support ticket, or a
          refund. Show the spinner and wait for the server.
        </p>
      </Takeaway>
    </div>
  );
}

export default React19HooksShowcase;
