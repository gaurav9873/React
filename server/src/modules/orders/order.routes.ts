import { Router } from 'express';
import { asyncHandler } from '../../middleware/asyncHandler.ts';
import { authenticate } from '../../middleware/authenticate.ts';
import { authorize } from '../../middleware/authorize.ts';
import { validate } from '../../middleware/validate.ts';
import { idParamSchema } from '../products/product.schema.ts';
import * as controller from './order.controller.ts';
import { checkoutSchema, orderQuerySchema, updateStatusSchema } from './order.schema.ts';

export const orderRouter: Router = Router();

// Every order route is authenticated — there is no anonymous checkout in this app, so the
// guard goes on the whole router rather than being repeated (and one day forgotten) per route.
orderRouter.use(authenticate);

orderRouter.post('/', validate({ body: checkoutSchema }), asyncHandler(controller.create));

orderRouter.get('/', validate({ query: orderQuerySchema }), asyncHandler(controller.list));

orderRouter.get('/:id', validate({ params: idParamSchema }), asyncHandler(controller.getOne));

orderRouter.patch(
  '/:id/status',
  authorize('admin'),
  validate({ params: idParamSchema, body: updateStatusSchema }),
  asyncHandler(controller.updateStatus),
);
