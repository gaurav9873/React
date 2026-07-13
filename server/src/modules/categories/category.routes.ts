import { Router } from 'express';
import { asyncHandler } from '../../middleware/asyncHandler.ts';
import * as controller from './category.controller.ts';

export const categoryRouter: Router = Router();

// Public: the filter sidebar renders before anyone has logged in.
categoryRouter.get('/', asyncHandler(controller.list));
