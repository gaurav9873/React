import { z } from 'zod';
import { MAX_PAGE_SIZE } from '../../utils/pagination.ts';

export const reviewQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(MAX_PAGE_SIZE).default(10),
});

export const createReviewSchema = z.object({
  rating: z.number().int().min(1, 'Rating must be 1-5').max(5, 'Rating must be 1-5'),
  comment: z.string().trim().min(10, 'Tell us a little more (10+ characters)').max(2000),
});

export type ReviewQueryInput = z.infer<typeof reviewQuerySchema>;
export type CreateReviewInput = z.infer<typeof createReviewSchema>;
