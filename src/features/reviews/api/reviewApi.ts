import { api } from '@/lib/apiClient';
import type { PaginationMeta, Review } from '@/types/api';

export const REVIEWS_PAGE_SIZE = 5;

export interface CreateReviewPayload {
  rating: number;
  comment: string;
}

export async function fetchReviews(
  productId: number,
  page: number,
  signal?: AbortSignal,
): Promise<{ items: Review[]; meta: PaginationMeta }> {
  const params = new URLSearchParams({
    page: String(page),
    pageSize: String(REVIEWS_PAGE_SIZE),
  });
  return api.getPage<Review>(`/products/${productId}/reviews?${params}`, { signal });
}

/**
 * The server enforces one review per user per product and answers a second attempt with a
 * 409. That check MUST live on the server: a client-side "have you already reviewed this?"
 * is a UX affordance, never a constraint — anyone can POST twice with curl. The UI's job is
 * to translate the server's `CONFLICT` into something a human understands, which is what
 * `ReviewForm` does.
 */
export async function createReview(
  productId: number,
  payload: CreateReviewPayload,
): Promise<Review> {
  return api.post<Review>(`/products/${productId}/reviews`, payload);
}
