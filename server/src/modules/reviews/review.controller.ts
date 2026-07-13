import type { Request, Response } from 'express';
import { requireUser } from '../../middleware/authenticate.ts';
import { getBody, getParams, getQuery } from '../../middleware/validate.ts';
import type { ApiSuccess, Review } from '../../types/api.ts';
import type { IdParam } from '../products/product.schema.ts';
import type { CreateReviewInput, ReviewQueryInput } from './review.schema.ts';
import * as reviewService from './review.service.ts';

/** Mounted at /api/products/:id/reviews — see products/product.routes.ts. */
export async function list(req: Request, res: Response): Promise<void> {
  const { id } = getParams<IdParam>(req);
  const page = await reviewService.listReviews(id, getQuery<ReviewQueryInput>(req));
  res.json({ data: page.items, meta: page.meta } satisfies ApiSuccess<Review[]>);
}

export async function create(req: Request, res: Response): Promise<void> {
  const { id } = getParams<IdParam>(req);

  // The author is taken from the verified token, NEVER from the body. If the client could
  // send `userId`, anyone could post reviews signed with someone else's name — an
  // authorization bug dressed up as a data field.
  const user = requireUser(req);

  const review = await reviewService.createReview(id, user.id, getBody<CreateReviewInput>(req));
  res.status(201).json({ data: review } satisfies ApiSuccess<Review>);
}
