/** The reviews feature's public API. Consumed by `ProductDetailPage`. */

export { ReviewList, type ReviewListProps } from './components/ReviewList';
export { ReviewForm, type ReviewFormProps } from './components/ReviewForm';
export { RatingSummary, type RatingSummaryProps } from './components/RatingSummary';

export { useReviews } from './hooks/useReviews';
export { useCreateReview } from './hooks/useCreateReview';

export {
  fetchReviews,
  createReview,
  REVIEWS_PAGE_SIZE,
  type CreateReviewPayload,
} from './api/reviewApi';
