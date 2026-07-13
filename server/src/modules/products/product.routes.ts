import { Router } from 'express';
import { asyncHandler } from '../../middleware/asyncHandler.ts';
import { authenticate } from '../../middleware/authenticate.ts';
import { authorize } from '../../middleware/authorize.ts';
import { validate } from '../../middleware/validate.ts';
import { reviewRouter } from '../reviews/review.routes.ts';
import * as controller from './product.controller.ts';
import {
  createProductSchema,
  idParamSchema,
  productQuerySchema,
  slugParamSchema,
  updateProductSchema,
} from './product.schema.ts';

export const productRouter: Router = Router();

/*
 * ROUTE ORDER MATTERS. Express matches top-down and stops at the first hit.
 *
 * `/:slug` is a wildcard: it would happily match the literal path "/42/related" if it were
 * declared first (well, it would match "/42", and "/42/related" would 404). The specific,
 * literal-prefixed routes therefore come before the catch-all parameterised one. This bites
 * everyone once.
 */

productRouter.get('/', validate({ query: productQuerySchema }), asyncHandler(controller.list));

productRouter.get(
  '/:id/related',
  validate({ params: idParamSchema }),
  asyncHandler(controller.getRelated),
);

// Reviews are nested under the product they belong to, because that is the only way a client
// ever wants them. The handlers and their schemas stay in the reviews module; this line is
// only the URL shape. (See review.routes.ts on `mergeParams`.)
productRouter.use('/:id/reviews', reviewRouter);

/* --- Admin writes. `authenticate` must precede `authorize`: you cannot check a role you
       have not established yet. ------------------------------------------------------- */

productRouter.post(
  '/',
  authenticate,
  authorize('admin'),
  validate({ body: createProductSchema }),
  asyncHandler(controller.create),
);

productRouter.patch(
  '/:id',
  authenticate,
  authorize('admin'),
  validate({ params: idParamSchema, body: updateProductSchema }),
  asyncHandler(controller.update),
);

productRouter.delete(
  '/:id',
  authenticate,
  authorize('admin'),
  validate({ params: idParamSchema }),
  asyncHandler(controller.remove),
);

// The catch-all, last.
productRouter.get('/:slug', validate({ params: slugParamSchema }), asyncHandler(controller.getBySlug));
