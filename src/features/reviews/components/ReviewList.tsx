import { MessageSquareOff, RotateCcw } from 'lucide-react';
import {
  Alert,
  Avatar,
  Button,
  EmptyState,
  Pagination,
  Rating,
  Skeleton,
  SkeletonText,
} from '@/components/ui';
import { cn } from '@/lib/cn';
import { formatRelative } from '@/lib/format';
import type { Review } from '@/types/api';

export interface ReviewListProps {
  reviews: readonly Review[];
  isLoading: boolean;
  isError: boolean;
  error?: Error | null;
  onRetry?: () => void;
  page: number;
  totalPages: number;
  onPageChange: (page: number) => void;
  /** True while the previous page's data is still on screen. */
  isStale?: boolean;
}

export function ReviewList({
  reviews,
  isLoading,
  isError,
  error,
  onRetry,
  page,
  totalPages,
  onPageChange,
  isStale = false,
}: ReviewListProps) {
  if (isError) {
    return (
      <Alert variant="error" title="Couldn’t load reviews">
        <p className="mb-3">{error?.message ?? 'Please try again.'}</p>
        {onRetry && (
          <Button
            variant="outline"
            size="sm"
            onClick={onRetry}
            leftIcon={<RotateCcw aria-hidden="true" className="h-4 w-4" />}
          >
            Try again
          </Button>
        )}
      </Alert>
    );
  }

  if (isLoading) {
    // The skeleton mirrors the real row's geometry (40px avatar, two lines of text) so the
    // swap costs zero layout shift. A skeleton that is the wrong height is worse than no
    // skeleton — it promises a layout and then breaks the promise.
    return (
      <div aria-hidden="true" className="space-y-6">
        {Array.from({ length: 3 }, (_, i) => (
          <div key={i} className="flex gap-3">
            <Skeleton className="h-10 w-10 shrink-0 rounded-full" />
            <div className="flex-1 space-y-2">
              <Skeleton className="h-4 w-32" />
              <SkeletonText lines={2} />
            </div>
          </div>
        ))}
      </div>
    );
  }

  if (reviews.length === 0) {
    return (
      <EmptyState
        icon={<MessageSquareOff aria-hidden="true" className="h-8 w-8" />}
        title="No reviews yet"
        description="Be the first to share what you think about this product."
      />
    );
  }

  return (
    <div className={cn('space-y-6', isStale && 'opacity-60 transition-opacity')}>
      {/* A <ul> and not a stack of <div>s: a screen reader announces "list, 5 items" and
          lets the user jump between them. Semantics are free; a div soup is not. */}
      <ul className="divide-y divide-neutral-200 dark:divide-neutral-800">
        {reviews.map((review) => (
          <li
            key={review.id}
            className={cn(
              'flex gap-3 py-5 first:pt-0',
              // The optimistic row (negative id — see useCreateReview) is visibly, honestly
              // marked as not-yet-confirmed. Rendering it identically to a persisted review
              // would be a lie the UI cannot yet back up.
              review.id < 0 && 'opacity-70',
            )}
          >
            <Avatar src={review.userAvatarUrl} name={review.userName} size="md" />

            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                <span className="text-sm font-medium text-neutral-900 dark:text-neutral-100">
                  {review.userName}
                </span>
                {/* <time> with a machine-readable dateTime. "3 days ago" is friendly but
                    ambiguous and untranslatable by a crawler; the attribute carries the
                    exact instant, and the title gives a hover tooltip with the real date. */}
                <time
                  dateTime={review.createdAt}
                  title={new Date(review.createdAt).toLocaleString()}
                  className="text-xs text-neutral-500 dark:text-neutral-400"
                >
                  {review.id < 0 ? 'Posting…' : formatRelative(review.createdAt)}
                </time>
              </div>

              <div className="mt-1">
                <Rating value={review.rating} size="sm" />
              </div>

              <p className="mt-2 text-sm break-words whitespace-pre-line text-neutral-700 dark:text-neutral-300">
                {review.comment}
              </p>
            </div>
          </li>
        ))}
      </ul>

      {totalPages > 1 && (
        <nav aria-label="Review pages" className="flex justify-center">
          <Pagination page={page} totalPages={totalPages} onPageChange={onPageChange} />
        </nav>
      )}
    </div>
  );
}
