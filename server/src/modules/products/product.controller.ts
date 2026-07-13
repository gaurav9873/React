import type { Request, Response } from 'express';
import { getBody, getParams, getQuery } from '../../middleware/validate.ts';
import type { ApiSuccess, Product } from '../../types/api.ts';
import * as productService from './product.service.ts';
import type {
  CreateProductInput,
  IdParam,
  ProductQueryInput,
  SlugParam,
  UpdateProductInput,
} from './product.schema.ts';

export async function list(req: Request, res: Response): Promise<void> {
  const page = await productService.listProducts(getQuery<ProductQueryInput>(req));

  // `meta` sits alongside `data`, not inside it: the envelope is the same shape for every
  // endpoint, and the client's unwrap helper reads `data` without caring about pagination.
  const body: ApiSuccess<Product[]> = { data: page.items, meta: page.meta };
  res.json(body);
}

export async function getBySlug(req: Request, res: Response): Promise<void> {
  const { slug } = getParams<SlugParam>(req);
  const product = await productService.getProductBySlug(slug);
  res.json({ data: product } satisfies ApiSuccess<Product>);
}

export async function getRelated(req: Request, res: Response): Promise<void> {
  const { id } = getParams<IdParam>(req);
  const products = await productService.getRelatedProducts(id);
  res.json({ data: products } satisfies ApiSuccess<Product[]>);
}

export async function create(req: Request, res: Response): Promise<void> {
  const product = await productService.createProduct(getBody<CreateProductInput>(req));
  // 201 + the created resource: the client can put it straight into its cache without a
  // follow-up GET.
  res.status(201).json({ data: product } satisfies ApiSuccess<Product>);
}

export async function update(req: Request, res: Response): Promise<void> {
  const { id } = getParams<IdParam>(req);
  const product = await productService.updateProduct(id, getBody<UpdateProductInput>(req));
  res.json({ data: product } satisfies ApiSuccess<Product>);
}

export async function remove(req: Request, res: Response): Promise<void> {
  const { id } = getParams<IdParam>(req);
  await productService.softDeleteProduct(id);
  // 200 with a body rather than 204: the envelope contract says every success has `data`,
  // and a client that always parses JSON should not have to special-case one route.
  res.json({ data: { success: true } } satisfies ApiSuccess<{ success: boolean }>);
}
