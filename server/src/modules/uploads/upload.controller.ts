import type { Request, Response } from 'express';
import { AppError } from '../../middleware/errorHandler.ts';
import type { ApiSuccess } from '../../types/api.ts';

export async function uploadImage(req: Request, res: Response): Promise<void> {
  if (!req.file) {
    throw new AppError(422, 'VALIDATION_ERROR', 'No image was uploaded.', {
      image: ['An image file is required'],
    });
  }

  // A relative URL, not an absolute one. Baking `http://localhost:4000` into the database
  // means every stored row breaks the day the API moves to a real domain (or the day you
  // put a CDN in front of it). The client resolves it against its API base URL.
  const url = `/uploads/${req.file.filename}`;

  res.status(201).json({ data: { url } } satisfies ApiSuccess<{ url: string }>);
}
