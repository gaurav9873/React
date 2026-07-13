import { z } from 'zod';
import { MAX_PAGE_SIZE } from '../../utils/pagination.ts';

/**
 * THE SORT WHITELIST — the one place where a user-supplied string is allowed anywhere near
 * an SQL identifier.
 *
 * Values can be parameterised (`WHERE price > ?`); **identifiers cannot**. There is no
 * placeholder syntax for a column name — `ORDER BY ?` is not valid SQL, because the query
 * planner must know the column before it can plan. So a dynamic sort column has to be
 * concatenated into the SQL string, and the *only* safe way to concatenate anything into
 * SQL is to make sure it never came from the user in the first place.
 *
 * That is what this map is. The client sends a key from a closed set (`price_asc`); the
 * server looks that key up and uses the SQL *it* wrote. An unknown key does not reach the
 * database at all — zod rejects it at the edge, and the lookup falls back to `newest`. The
 * user's string is compared, never interpolated. Same pattern for any dynamic table name,
 * column name, or ASC/DESC.
 *
 * Every clause ends with `p.id DESC` as a tiebreaker. Without it, rows with an identical
 * sort key have no defined order, and MySQL is free to return them differently on page 1
 * and page 2 — so a product can appear twice, or never, as you page through. Deterministic
 * pagination requires a total order, and only a unique column gives you one.
 */
export const SORT_WHITELIST: Record<string, string> = {
  newest: 'p.created_at DESC, p.id DESC',
  price_asc: 'p.price ASC, p.id DESC',
  price_desc: 'p.price DESC, p.id DESC',
  rating_desc: 'p.rating_avg DESC, p.rating_count DESC, p.id DESC',
  title_asc: 'p.title ASC, p.id DESC',
};

export const productQuerySchema = z.object({
  q: z.string().trim().min(1).max(100).optional(),
  category: z.string().trim().max(140).optional(),
  // `z.coerce` is what turns the string "25" from the query string into the number 25.
  minPrice: z.coerce.number().min(0).max(1_000_000).optional(),
  maxPrice: z.coerce.number().min(0).max(1_000_000).optional(),
  minRating: z.coerce.number().min(0).max(5).optional(),
  // Plain `Boolean("false")` is `true`, so coercion here must be explicit about the strings
  // a URL can actually contain.
  inStock: z
    .enum(['true', 'false'])
    .transform((value) => value === 'true')
    .optional(),
  sort: z.enum(['newest', 'price_asc', 'price_desc', 'rating_desc', 'title_asc']).default('newest'),
  page: z.coerce.number().int().min(1).default(1),
  // Capped: see MAX_PAGE_SIZE — an uncapped page size is a free DoS.
  pageSize: z.coerce.number().int().min(1).max(MAX_PAGE_SIZE).default(12),
});

export type ProductQueryInput = z.infer<typeof productQuerySchema>;

export const slugParamSchema = z.object({
  slug: z.string().trim().min(1).max(220),
});

export const idParamSchema = z.object({
  // Path params are strings; every service below expects a real number.
  id: z.coerce.number().int().positive(),
});

export type IdParam = z.infer<typeof idParamSchema>;
export type SlugParam = z.infer<typeof slugParamSchema>;

const money = z.number().min(0).max(1_000_000).multipleOf(0.01, 'Price must be in whole cents');

export const createProductSchema = z
  .object({
    sku: z
      .string()
      .trim()
      .min(3)
      .max(40)
      .regex(/^[A-Z0-9-]+$/, 'SKU must be uppercase letters, digits and dashes'),
    title: z.string().trim().min(3).max(200),
    description: z.string().trim().min(10).max(5000),
    price: money,
    compareAtPrice: money.nullish(),
    stock: z.number().int().min(0).max(1_000_000),
    categoryId: z.number().int().positive(),
    imageUrl: z.string().url().max(500),
    isActive: z.boolean().default(true),
  })
  // A "discount" that raises the price is either a bug or a dark pattern. Cross-field rules
  // belong in the schema, not scattered through the service.
  .refine(
    (value) => value.compareAtPrice == null || value.compareAtPrice > value.price,
    { message: 'Compare-at price must be higher than the price', path: ['compareAtPrice'] },
  );

/**
 * PATCH, so every field is optional — but `.partial()` on the *inner* object, because a
 * refinement cannot be made partial. Re-checking the discount rule requires both values, so
 * it is enforced in the service where the current row is known.
 */
export const updateProductSchema = z
  .object({
    sku: z.string().trim().min(3).max(40).regex(/^[A-Z0-9-]+$/).optional(),
    title: z.string().trim().min(3).max(200).optional(),
    description: z.string().trim().min(10).max(5000).optional(),
    price: money.optional(),
    compareAtPrice: money.nullish(),
    stock: z.number().int().min(0).max(1_000_000).optional(),
    categoryId: z.number().int().positive().optional(),
    imageUrl: z.string().url().max(500).optional(),
    isActive: z.boolean().optional(),
  })
  .refine((value) => Object.keys(value).length > 0, {
    message: 'Provide at least one field to update',
  });

export type CreateProductInput = z.infer<typeof createProductSchema>;
export type UpdateProductInput = z.infer<typeof updateProductSchema>;
