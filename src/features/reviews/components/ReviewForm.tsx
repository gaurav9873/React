import { useId } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useForm, Controller } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Alert, Button, Card, Rating } from '@/components/ui';
import { useAuth } from '@/context/AuthContext';
import { useToast } from '@/context/ToastContext';
import { cn } from '@/lib/cn';
import { useCreateReview } from '../hooks/useCreateReview';

/**
 * ONE schema, used three ways: it validates, it produces the error messages, AND it is the
 * source of the TypeScript type via `z.infer`. Hand-writing a `ReviewFormValues` interface
 * next to the schema is how the two drift — add a field to one, forget the other, and the
 * compiler cheerfully says nothing.
 *
 * The same shape is enforced AGAIN on the server. Client validation is a UX feature (fast,
 * inline, no round-trip); it is not a security boundary, because anyone can POST straight
 * to the API. Both, always.
 */
const reviewSchema = z.object({
  rating: z
    .number({ message: 'Please choose a rating' })
    .int()
    .min(1, 'Please choose a rating')
    .max(5),
  comment: z
    .string()
    .trim()
    .min(10, 'Tell us a little more — at least 10 characters.')
    .max(500, 'Please keep it under 500 characters.'),
});

type ReviewFormValues = z.infer<typeof reviewSchema>;

export interface ReviewFormProps {
  productId: number;
  productTitle: string;
}

export function ReviewForm({ productId, productTitle }: ReviewFormProps) {
  const { isAuthenticated } = useAuth();
  const { toast } = useToast();
  const navigate = useNavigate();
  const location = useLocation();
  const createReview = useCreateReview(productId);
  const commentId = useId();

  const {
    control,
    register,
    handleSubmit,
    reset,
    watch,
    formState: { errors, isSubmitting },
  } = useForm<ReviewFormValues>({
    resolver: zodResolver(reviewSchema),
    defaultValues: { rating: 0, comment: '' },
    // Validate on blur, not on every keystroke. `onChange` mode shows "at least 10
    // characters" while the user is typing their second character, which reads as the form
    // shouting at them for a mistake they have not finished making yet. Once a field HAS
    // errored, RHF re-validates it on change so the message clears the instant it is fixed —
    // which is the behaviour people actually want.
    mode: 'onBlur',
  });

  /* ---- gate: signed-out users -------------------------------------- */
  if (!isAuthenticated) {
    return (
      <Card>
        <Card.Body>
          <div className="flex flex-col items-start gap-3">
            <p className="text-sm text-neutral-600 dark:text-neutral-400">
              Bought this? Share what you think — sign in to leave a review.
            </p>
            {/*
              The return path is carried in the URL, not stashed in a module variable or in
              sessionStorage. Same argument as the catalogue filters: the URL survives the
              full page reload that an auth round-trip or a hard refresh will put it through,
              and a module variable does not. Sending the user to /login and then dumping
              them on the home page is the small indignity this one line prevents.
            */}
            <Button
              variant="primary"
              size="sm"
              onClick={() =>
                navigate(
                  `/login?redirect=${encodeURIComponent(location.pathname + location.search)}`,
                )
              }
            >
              Sign in to review
            </Button>
          </div>
        </Card.Body>
      </Card>
    );
  }

  /* ---- the 409 ------------------------------------------------------ */
  // Branch on the CODE, never on the message. `error.message` is a human string that a
  // backend engineer will reword or translate one day, and the UI would silently stop
  // recognising it. `code` is the stable, machine-readable half of the contract — that is
  // the entire reason ApiError carries both.
  const alreadyReviewed = createReview.error?.code === 'CONFLICT';
  const otherError =
    createReview.error && !alreadyReviewed ? createReview.error.message : null;

  const comment = watch('comment') ?? '';

  const onSubmit = handleSubmit(async (values) => {
    try {
      await createReview.mutateAsync(values);
      // Reset only on success. Wiping the textarea on failure would delete the paragraph the
      // user just wrote because their connection dropped — an unforgivable thing to do to
      // someone, and a surprisingly common bug in forms that reset in a `finally`.
      reset();
      toast('Thanks — your review is live.', 'success');
    } catch {
      // Swallowed on purpose: the mutation's error state is already rendered inline below,
      // and mutateAsync rejects purely so this await does not fall through to `reset()`.
      // An unhandled rejection here would also spam the console for a fully-handled case.
    }
  });

  if (alreadyReviewed) {
    return (
      <Alert variant="info" title="You’ve already reviewed this product">
        You can only leave one review per product. Thanks for sharing your thoughts on{' '}
        {productTitle}.
      </Alert>
    );
  }

  return (
    <Card>
      <Card.Body>
        {/* `noValidate` turns OFF the browser's native bubbles so zod's messages are the only
            ones the user sees — two competing validation UIs is worse than either alone. */}
        <form onSubmit={onSubmit} noValidate className="space-y-4">
          <h3 className="text-base font-semibold text-neutral-900 dark:text-neutral-100">
            Write a review
          </h3>

          {otherError && <Alert variant="error">{otherError}</Alert>}

          {/*
            `Rating` is a CUSTOM control — it has no <input> for RHF's `register` to attach a
            ref to. `Controller` is the bridge for exactly this case: it owns the value and
            hands the component a `value`/`onChange` pair, keeping the field inside RHF's
            validation and dirty tracking instead of stranding it in a parallel `useState`
            that the resolver never sees.
          */}
          <Controller
            name="rating"
            control={control}
            render={({ field }) => (
              <div>
                <span className="mb-1 block text-sm font-medium text-neutral-700 dark:text-neutral-300">
                  Your rating
                </span>
                <Rating
                  value={field.value}
                  interactive
                  onChange={field.onChange}
                  size="lg"
                />
                {errors.rating && (
                  <p role="alert" className="mt-1 text-sm text-red-600">
                    {errors.rating.message}
                  </p>
                )}
              </div>
            )}
          />

          <div>
            <label
              htmlFor={commentId}
              className="mb-1 block text-sm font-medium text-neutral-700 dark:text-neutral-300"
            >
              Your review
            </label>
            <textarea
              id={commentId}
              rows={4}
              {...register('comment')}
              aria-invalid={errors.comment ? 'true' : 'false'}
              // Points the error message AT the field. Without it, a screen reader announces
              // "Your review, invalid entry" and never reads the reason — the message is
              // sitting in a <p> the user has no way to associate with this input.
              aria-describedby={errors.comment ? `${commentId}-error` : `${commentId}-hint`}
              className={cn(
                'focus:ring-brand-500 w-full rounded-lg border bg-white px-3 py-2 text-sm focus:ring-2 focus:outline-none dark:bg-neutral-900',
                errors.comment
                  ? 'border-red-500'
                  : 'border-neutral-300 dark:border-neutral-700',
              )}
              placeholder={`What did you think of the ${productTitle}?`}
            />

            <div className="mt-1 flex items-start justify-between gap-4">
              {errors.comment ? (
                <p id={`${commentId}-error`} role="alert" className="text-sm text-red-600">
                  {errors.comment.message}
                </p>
              ) : (
                <p
                  id={`${commentId}-hint`}
                  className="text-sm text-neutral-500 dark:text-neutral-400"
                >
                  10–500 characters.
                </p>
              )}
              {/* The counter is NOT a maxLength attribute. A hard cap silently swallows the
                  501st keystroke and the user cannot tell whether the keyboard broke; a
                  visible counter plus a validation message tells them what happened. */}
              <span
                className={cn(
                  'shrink-0 text-xs tabular-nums',
                  comment.length > 500 ? 'text-red-600' : 'text-neutral-400',
                )}
              >
                {comment.length}/500
              </span>
            </div>
          </div>

          <Button type="submit" variant="primary" isLoading={isSubmitting}>
            Post review
          </Button>
        </form>
      </Card.Body>
    </Card>
  );
}
