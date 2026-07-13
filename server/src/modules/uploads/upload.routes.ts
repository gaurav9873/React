import { Router } from 'express';
import { asyncHandler } from '../../middleware/asyncHandler.ts';
import { authenticate } from '../../middleware/authenticate.ts';
import { authorize } from '../../middleware/authorize.ts';
import { uploadImage } from '../../middleware/upload.ts';
import * as controller from './upload.controller.ts';

export const uploadRouter: Router = Router();

/*
 * ORDER IS SECURITY-CRITICAL HERE.
 *
 * `authenticate` and `authorize` run BEFORE multer. If the upload middleware came first, an
 * anonymous caller could stream a 2MB file to our disk and only *then* be told 401 — the
 * bytes are already written, and an unauthenticated attacker has a free way to fill the
 * volume. Rejecting before a single byte of the body is consumed is the whole point of
 * putting the guards first.
 */
uploadRouter.post(
  '/image',
  authenticate,
  authorize('admin'),
  uploadImage,
  asyncHandler(controller.uploadImage),
);
