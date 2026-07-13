import type { Request, Response } from 'express';
import type { ApiSuccess, Category } from '../../types/api.ts';
import * as categoryService from './category.service.ts';

export async function list(_req: Request, res: Response): Promise<void> {
  const categories = await categoryService.listCategories();
  res.json({ data: categories } satisfies ApiSuccess<Category[]>);
}
