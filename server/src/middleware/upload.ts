import { randomBytes } from 'node:crypto';
import { existsSync, mkdirSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import multer from 'multer';
import type { FileFilterCallback } from 'multer';
import type { Request } from 'express';
import { env } from '../config/env.ts';
import { AppError } from './errorHandler.ts';

/** `server/uploads/` — resolved from this module, not from process.cwd(), which varies. */
export const UPLOAD_DIR = fileURLToPath(new URL('../../uploads/', import.meta.url));

if (!existsSync(UPLOAD_DIR)) {
  mkdirSync(UPLOAD_DIR, { recursive: true });
}

/**
 * The allowlist. Note it is an ALLOWlist, not a blocklist: a blocklist of "dangerous"
 * extensions is a game you lose (.php5, .phtml, .svgz, .jsp, whatever the next runtime
 * invents). Enumerate what you accept; reject everything else by default.
 *
 * SVG is deliberately absent even though it is an image: an SVG is an XML document that
 * can carry <script>, so serving a user-uploaded SVG from your own origin is a stored-XSS
 * primitive.
 */
const ALLOWED = new Map<string, string[]>([
  ['image/jpeg', ['.jpg', '.jpeg']],
  ['image/png', ['.png']],
  ['image/webp', ['.webp']],
  ['image/avif', ['.avif']],
]);

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => {
    cb(null, UPLOAD_DIR);
  },

  /**
   * NEVER USE `file.originalname` AS THE FILENAME.
   *
   * It is attacker-controlled text, and writing it straight to disk gives away the farm:
   *
   *   Path traversal. A name of `../../src/config/env.ts` — or on some stacks the encoded
   *   `..%2f..%2fapp.ts` — escapes the upload directory and overwrites application source.
   *   `path.basename` blunts that, but it is a patch on a design flaw.
   *
   *   Collisions. Two users uploading `photo.jpg` means the second silently destroys the
   *   first's image. Now user A's product shows user B's photo.
   *
   *   Null bytes / trick extensions. `shell.php%00.jpg` and friends have historically
   *   fooled naive extension checks in the layer *below* Node.
   *
   * The fix is to not have the problem: the client's name is used for exactly one thing —
   * reading its extension, which we then validate against the allowlist — and the file on
   * disk gets a name we generated. 16 random bytes is unguessable, so an attacker also
   * cannot enumerate other people's uploads.
   */
  filename: (_req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    const random = randomBytes(16).toString('hex');
    cb(null, `${Date.now()}-${random}${ext}`);
  },
});

/**
 * WHY CHECKING THE MIMETYPE ALONE IS NOT ENOUGH:
 *
 * `file.mimetype` is not detected by the server — it is copied verbatim out of the
 * `Content-Type` header of the multipart part, which the *client wrote*. `curl -F
 * "file=@shell.php;type=image/png"` sends a PHP script that claims to be a PNG, and multer
 * will faithfully report `image/png`. It is a hint, not a fact.
 *
 * So we require agreement between two independently-supplied signals — the declared
 * mimetype AND the file extension — which at least means a single forged header no longer
 * gets you in. That is still only defence in depth, not proof: neither says anything about
 * the bytes.
 *
 * The real guarantees, in order of importance, are:
 *   1. Serve uploads from a *separate origin* (or a CDN bucket) with
 *      `Content-Disposition: attachment` and a hard-coded Content-Type, so even a file
 *      that IS a script cannot execute in your origin's security context. This is the one
 *      that actually matters: `app.ts` serves /uploads with `X-Content-Type-Options:
 *      nosniff` for exactly this reason.
 *   2. Sniff the magic bytes (or better, re-encode the image through sharp) and discard
 *      anything that does not decode as the image it claims to be. Re-encoding also strips
 *      EXIF, which routinely carries the photographer's GPS coordinates.
 *   3. Never place the upload directory inside a path the server will execute.
 */
function fileFilter(_req: Request, file: Express.Multer.File, cb: FileFilterCallback): void {
  const allowedExtensions = ALLOWED.get(file.mimetype);
  const ext = path.extname(file.originalname).toLowerCase();

  if (!allowedExtensions || !allowedExtensions.includes(ext)) {
    cb(new AppError(422, 'VALIDATION_ERROR', 'Only JPEG, PNG, WebP or AVIF images are allowed.'));
    return;
  }

  cb(null, true);
}

export const uploadImage = multer({
  storage,
  fileFilter,
  limits: {
    // Enforced by multer as the stream is consumed, so an oversized upload is aborted
    // mid-flight rather than after we have already written 2GB to disk. Exceeding it
    // raises a MulterError, which the error handler maps to 413 PAYLOAD_TOO_LARGE.
    fileSize: env.MAX_UPLOAD_BYTES,
    // One file, one field. Stops a 10,000-field multipart bomb from exhausting memory.
    files: 1,
    fields: 5,
  },
}).single('image');
