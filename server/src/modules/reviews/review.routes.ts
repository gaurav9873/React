import { Router } from 'express';
import { asyncHandler } from '../../middleware/asyncHandler.ts';
import { authenticate } from '../../middleware/authenticate.ts';
import { validate } from '../../middleware/validate.ts';
import { idParamSchema } from '../products/product.schema.ts';
import * as controller from './review.controller.ts';
import { createReviewSchema, reviewQuerySchema } from './review.schema.ts';

/**
 * `mergeParams: true` is what makes a nested router work at all: without it, this router's
 * `req.params` is empty, and the `:id` captured by the parent's mount path
 * (`/products/:id/reviews`) is invisible here. It is the single most common reason a nested
 * router "cannot see the id".
 *
 * The routes live in the reviews module even though the URL lives under /products, because
 * the URL shape is a REST convention (a review only exists in the context of a product) while
 * the code ownership is a domain question. Mixing the two up is how product.routes.ts ends up
 * importing the review service.
 */
export const reviewRouter: Router = Router({ mergeParams: true });

reviewRouter.get(
  '/',
  validate({ params: idParamSchema, query: reviewQuerySchema }),
  asyncHandler(controller.list),
);

reviewRouter.post(
  '/',
  authenticate,
  validate({ params: idParamSchema, body: createReviewSchema }),
  asyncHandler(controller.create),
);
