import type { Request, Response } from 'express';
import { requireUser } from '../../middleware/authenticate.ts';
import { getBody, getParams, getQuery } from '../../middleware/validate.ts';
import type { ApiSuccess, Order } from '../../types/api.ts';
import type { IdParam } from '../products/product.schema.ts';
import type { CheckoutInput, OrderQueryInput, UpdateStatusInput } from './order.schema.ts';
import * as orderService from './order.service.ts';

export async function create(req: Request, res: Response): Promise<void> {
  // The buyer is the token holder. There is no `userId` in the checkout payload, so there is
  // no way to place an order in someone else's name.
  const user = requireUser(req);
  const order = await orderService.checkout(user.id, getBody<CheckoutInput>(req));
  res.status(201).json({ data: order } satisfies ApiSuccess<Order>);
}

export async function list(req: Request, res: Response): Promise<void> {
  const user = requireUser(req);
  // Scoped to the caller by construction — there is no query parameter that could widen it.
  const page = await orderService.listOrdersForUser(user.id, getQuery<OrderQueryInput>(req));
  res.json({ data: page.items, meta: page.meta } satisfies ApiSuccess<Order[]>);
}

export async function getOne(req: Request, res: Response): Promise<void> {
  const user = requireUser(req);
  const { id } = getParams<IdParam>(req);
  // Identity and role both come from the verified token; the service does the ownership
  // check in SQL. See the IDOR note in order.service.ts.
  const order = await orderService.getOrderById(id, user.id, user.role);
  res.json({ data: order } satisfies ApiSuccess<Order>);
}

export async function updateStatus(req: Request, res: Response): Promise<void> {
  const { id } = getParams<IdParam>(req);
  const order = await orderService.updateOrderStatus(id, getBody<UpdateStatusInput>(req));
  res.json({ data: order } satisfies ApiSuccess<Order>);
}
