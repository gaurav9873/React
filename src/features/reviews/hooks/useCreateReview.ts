import { useMutation, useQueryClient, type QueryKey } from '@tanstack/react-query';
import { useAuth } from '@/context/AuthContext';
import { ApiError } from '@/lib/apiClient';
import { keys } from '@/lib/queryKeys';
import type { Paginated, Review } from '@/types/api';
import { createReview, type CreateReviewPayload } from '../api/reviewApi';

type ReviewPage = Paginated<Review>;

/** What `onMutate` hands to `onError` / `onSettled` so a failure can be undone. */
interface MutationContext {
  previous: Array<[QueryKey, ReviewPage | undefined]>;
  optimisticId: number;
}

/**
 * ============================================================================
 * OPTIMISTIC UPDATE — the full four-phase pattern, and why each phase exists.
 * ============================================================================
 *
 * THE POINT: a review is a write the server will almost certainly accept (the user is
 * logged in, the form is validated, the product exists). Making the user watch a spinner
 * for 300ms to learn what we already knew is pure latency theatre. So we write the review
 * into the cache IMMEDIATELY, render it, and reconcile with the server afterwards. If the
 * write fails, we put the cache back exactly as it was.
 *
 * The rule of thumb for when this is appropriate: HIGH probability of success + LOW cost of
 * being wrong. Likes, votes, todo checkboxes, reviews: yes. Payments, "delete my account",
 * placing an order: absolutely not — never show a user a confirmed state you cannot honour.
 *
 * THE FOUR PHASES:
 *
 *  onMutate  — runs BEFORE the request. Cancel, snapshot, write. Its return value becomes
 *              the `context` argument of onError/onSettled/onSuccess.
 *  onError   — the request failed. Roll the cache back to the snapshot.
 *  onSuccess — the request succeeded. Swap the fake row for the server's real one.
 *  onSettled — ran either way. Invalidate, so the server (which knows the real id, the real
 *              timestamp, and the new rating average) gets the last word.
 *
 * WHY `cancelQueries` IS THE PHASE EVERYONE FORGETS — and the resulting bug is a nightmare
 * to reproduce:
 *
 *   t=0    a background refetch of the reviews list is already in flight (window focus,
 *          staleTime expiry, an earlier invalidate — you do not control this).
 *   t=10   the user submits. onMutate writes the optimistic review into the cache. The UI
 *          shows it.
 *   t=50   the request from t=0 — which the server answered BEFORE the review existed —
 *          lands, and React Query does what it is told: it writes that response into the
 *          cache. Your optimistic review is gone.
 *   t=300  the POST succeeds. The review reappears.
 *
 * The user sees their review appear, VANISH, and reappear. It reproduces maybe one time in
 * twenty, only on a slow network, and it is not a race in your code — it is a race between
 * a response you did not initiate and a cache write you did. `cancelQueries` aborts those
 * in-flight fetches (and marks them cancelled so their responses are discarded on arrival)
 * so that, for the duration of the mutation, this mutation is the only writer of that cache
 * entry.
 */
export function useCreateReview(productId: number) {
  const queryClient = useQueryClient();
  const { user } = useAuth();

  return useMutation<Review, ApiError, CreateReviewPayload, MutationContext>({
    mutationFn: (payload) => createReview(productId, payload),

    /* ---- 1. BEFORE THE REQUEST ------------------------------------- */
    onMutate: async (payload) => {
      const listKey = keys.reviews.forProduct(productId);

      // See the long note above. This must be awaited, and it must come FIRST — cancelling
      // after you have written is cancelling after the damage is possible.
      await queryClient.cancelQueries({ queryKey: listKey });

      // The snapshot. `getQueriesData` with a prefix grabs EVERY page of this product's
      // reviews, not just page 1 — roll back partially and you leave the cache in a state
      // that never existed.
      const previous = queryClient.getQueriesData<ReviewPage>({ queryKey: listKey });

      // A negative id so it can never collide with a real, server-assigned one, and so any
      // code that needs to spot the placeholder (to grey it out, to suppress a delete
      // button) has an unambiguous test: `id < 0`.
      const optimisticId = -Date.now();

      const optimistic: Review = {
        id: optimisticId,
        productId,
        userId: user?.id ?? 0,
        // We render from the AUTH context, not from a server echo — which is exactly why the
        // optimistic row looks real. If we had no local copy of the user's name and avatar,
        // an optimistic update would be impossible to render honestly and a pending state
        // would be the correct choice instead.
        userName: user?.name ?? 'You',
        userAvatarUrl: user?.avatarUrl ?? null,
        rating: payload.rating,
        comment: payload.comment,
        createdAt: new Date().toISOString(),
      };

      queryClient.setQueriesData<ReviewPage>({ queryKey: listKey }, (old) => {
        if (!old) return old;
        // Only page 1 — reviews are newest-first, so the new one belongs at the top of the
        // first page. Prepending it to every cached page would render it three times.
        if (old.meta.page !== 1) return old;

        return {
          items: [optimistic, ...old.items],
          // Bump `total` too. Forget this and the "12 reviews" heading disagrees with the
          // 13 rows underneath it until the invalidate lands — small, but it is exactly the
          // kind of tell that makes an optimistic UI feel fake.
          meta: { ...old.meta, total: old.meta.total + 1 },
        };
      });

      return { previous, optimisticId };
    },

    /* ---- 2. IT FAILED — UNDO --------------------------------------- */
    onError: (_error, _payload, context) => {
      // Restore the exact snapshot rather than trying to surgically remove the optimistic
      // row. "Put it back how it was" is total and cannot drift; "undo my specific change"
      // has to reason about everything that might have happened since, and gets it wrong.
      context?.previous.forEach(([key, data]) => {
        queryClient.setQueryData(key, data);
      });
      // Note: NO toast here. The form owns the error message, because a 409 ("you have
      // already reviewed this") is not an error the user should see as a red banner — it is
      // an inline explanation. See ReviewForm.
    },

    /* ---- 3. IT WORKED — SWAP THE FAKE FOR THE REAL ----------------- */
    onSuccess: (created, _payload, context) => {
      // The invalidate in onSettled would fix this anyway, but only after a round-trip.
      // Patching the real row in NOW means the placeholder's fake id and timestamp are gone
      // instantly and the refetch, when it lands, changes nothing visible.
      queryClient.setQueriesData<ReviewPage>(
        { queryKey: keys.reviews.forProduct(productId) },
        (old) => {
          if (!old) return old;
          return {
            ...old,
            items: old.items.map((review) =>
              review.id === context?.optimisticId ? created : review,
            ),
          };
        },
      );
    },

    /* ---- 4. EITHER WAY — LET THE SERVER HAVE THE LAST WORD --------- */
    onSettled: () => {
      // The server is the authority on things we cannot compute locally: the review's real
      // id and createdAt, and — crucially — the product's recomputed `ratingAvg` and
      // `ratingCount`, which are denormalised onto the Product row. Without this second
      // invalidate the star rating at the top of the page would still say 4.2 while the
      // reviews below it contain the 5-star review that just made it 4.3.
      void queryClient.invalidateQueries({ queryKey: keys.reviews.forProduct(productId) });
      void queryClient.invalidateQueries({ queryKey: keys.products.details() });
      // Deliberately NOT invalidating `keys.products.lists()`: refetching every cached page
      // of the catalogue to nudge one product's average by 0.1 stars is a lot of network for
      // a change nobody is looking at. The catalogue's 30s staleTime will pick it up.
    },

    // Retrying a mutation is a different question from retrying a query: a query is
    // idempotent, a POST is not. A retried "create review" that actually succeeded the first
    // time (and only the response was lost) creates a duplicate — or, here, a 409. So: no
    // automatic retry.
    retry: false,
  });
}
