import type { RowDataPacket } from 'mysql2/promise';
import { execute, query, withTransaction } from '../../config/db.ts';
import { AppError } from '../../middleware/errorHandler.ts';
import type { Paginated, Review } from '../../types/api.ts';
import { buildMeta, offsetOf } from '../../utils/pagination.ts';
import type { CreateReviewInput, ReviewQueryInput } from './review.schema.ts';

interface ReviewRow extends RowDataPacket {
  id: number;
  product_id: number;
  user_id: number;
  user_name: string;
  user_avatar_url: string | null;
  rating: number;
  comment: string;
  created_at: Date;
  total_count: number;
}

function toReview(row: ReviewRow): Review {
  return {
    id: row.id,
    productId: row.product_id,
    userId: row.user_id,
    userName: row.user_name,
    userAvatarUrl: row.user_avatar_url,
    rating: Number(row.rating),
    comment: row.comment,
    createdAt: row.created_at.toISOString(),
  };
}

export async function listReviews(
  productId: number,
  input: ReviewQueryInput,
): Promise<Paginated<Review>> {
  // The author's name and avatar come from a JOIN, not from denormalised columns on the
  // review: a user who changes their display name should change it everywhere. (Contrast
  // with order_items, where the snapshot is exactly what you *do* want — the difference is
  // whether the value is a historical fact or a current attribute.)
  const rows = await query<ReviewRow>(
    `SELECT r.id, r.product_id, r.user_id, u.name AS user_name, u.avatar_url AS user_avatar_url,
            r.rating, r.comment, r.created_at,
            COUNT(*) OVER() AS total_count
       FROM reviews r
       JOIN users u ON u.id = r.user_id
      WHERE r.product_id = ?
      ORDER BY r.created_at DESC, r.id DESC
      LIMIT ? OFFSET ?`,
    [productId, input.pageSize, offsetOf(input.page, input.pageSize)],
  );

  const total = rows[0]?.total_count ?? 0;

  return {
    items: rows.map(toReview),
    meta: buildMeta(input.page, input.pageSize, total),
  };
}

interface ExistsRow extends RowDataPacket {
  id: number;
}

/**
 * Creating a review is TWO writes that must agree: the review row, and the product's
 * denormalised `rating_avg` / `rating_count`.
 *
 * They go in one transaction because a partial application is a permanent lie: if the
 * INSERT commits and the process dies before the UPDATE, the product shows 12 reviews with
 * an average computed from 11 of them, forever. Nothing ever notices, and nothing ever
 * fixes it. Either both writes land or neither does.
 *
 * The average is recomputed with a fresh `AVG(rating)` over the reviews table rather than
 * being nudged incrementally (`(avg * n + rating) / (n + 1)`). The incremental form is
 * faster and *drifts*: it accumulates floating-point error, and any bug or manual DELETE
 * puts the counter permanently out of step with reality. Recomputing inside the same
 * transaction means the denormalised value is always derivable from the source of truth —
 * which is the only thing that makes denormalisation safe.
 */
export async function createReview(
  productId: number,
  userId: number,
  input: CreateReviewInput,
): Promise<Review> {
  const reviewId = await withTransaction(async (conn) => {
    const products = await query<ExistsRow>(
      `SELECT id FROM products WHERE id = ? AND is_active = 1 LIMIT 1`,
      [productId],
      conn,
    );
    if (products.length === 0) {
      throw new AppError(404, 'NOT_FOUND', 'Product not found.');
    }

    // The friendly path. The UNIQUE index (uq_reviews_user_product) is what actually
    // *enforces* one-review-per-user — this check exists only so the common case gets a
    // clear 409 instead of a raw duplicate-key error. Two simultaneous submissions would
    // both pass here; the index catches the loser, and the error handler maps ER_DUP_ENTRY
    // to the same 409. Belt (readable error) and braces (correctness under concurrency).
    const existing = await query<ExistsRow>(
      `SELECT id FROM reviews WHERE product_id = ? AND user_id = ? LIMIT 1`,
      [productId, userId],
      conn,
    );
    if (existing.length > 0) {
      throw new AppError(409, 'CONFLICT', 'You have already reviewed this product.');
    }

    const result = await execute(
      `INSERT INTO reviews (product_id, user_id, rating, comment) VALUES (?, ?, ?, ?)`,
      [productId, userId, input.rating, input.comment],
      conn,
    );

    // A correlated subquery, so the aggregate is computed by the database over the rows this
    // transaction can see — including the INSERT above, which is not yet visible to anyone
    // else. Doing the arithmetic in JS would mean reading, computing, and writing back:
    // a read-modify-write with a race in the middle.
    await execute(
      `UPDATE products p
          SET p.rating_count = (SELECT COUNT(*) FROM reviews WHERE product_id = p.id),
              p.rating_avg   = (SELECT COALESCE(AVG(rating), 0) FROM reviews WHERE product_id = p.id)
        WHERE p.id = ?`,
      [productId],
      conn,
    );

    return result.insertId;
  });

  const rows = await query<ReviewRow>(
    `SELECT r.id, r.product_id, r.user_id, u.name AS user_name, u.avatar_url AS user_avatar_url,
            r.rating, r.comment, r.created_at, 0 AS total_count
       FROM reviews r
       JOIN users u ON u.id = r.user_id
      WHERE r.id = ?`,
    [reviewId],
  );

  const row = rows[0];
  if (!row) {
    throw new AppError(500, 'INTERNAL_ERROR', 'Failed to load the created review.');
  }
  return toReview(row);
}
