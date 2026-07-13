import type { RowDataPacket } from 'mysql2/promise';
import { execute, query } from '../../config/db.ts';
import type { SqlParams } from '../../config/db.ts';
import { AppError } from '../../middleware/errorHandler.ts';
import type { Paginated, Product } from '../../types/api.ts';
import { buildMeta, offsetOf } from '../../utils/pagination.ts';
import { slugify } from '../../utils/slug.ts';
import { toProduct, type ProductRow, type ProductRowWithCount } from './product.mapper.ts';
import {
  SORT_WHITELIST,
  type CreateProductInput,
  type ProductQueryInput,
  type UpdateProductInput,
} from './product.schema.ts';

/*
 * ============================================================================
 * SQL INJECTION — read this once, then never write string-interpolated SQL again.
 * ============================================================================
 *
 * Every query in this file passes user input as a `?` placeholder with the values supplied
 * separately. That is not a style preference; it is the entire defence.
 *
 * The naive version of the search below would be:
 *
 *     const sql = `SELECT * FROM products WHERE title LIKE '%${q}%'`;   // NEVER
 *
 * Send `q = x'; DROP TABLE users; --` and the string you built is now two statements. The
 * database has no way to know that the second one was not your idea: by the time it sees
 * the text, *code and data have been concatenated into the same string* and the boundary
 * between them is gone. That is the whole vulnerability, and it is why escaping-by-hand is
 * a losing game — you are trying to reconstruct a boundary you already destroyed, against
 * an attacker who knows more edge cases than you do (quoting styles, charset tricks,
 * comment syntax, `\` escapes under different sql_modes).
 *
 * A placeholder keeps the boundary. The SQL *text* is fixed and comes only from this file;
 * the values travel separately and are only ever interpreted as literals. `x'; DROP TABLE
 * users; --` becomes exactly what it should be: a product title nobody sells. There is no
 * input that can escape a parameter, because the parameter is never parsed as SQL.
 *
 * The one thing placeholders cannot do is stand in for an **identifier** — a column, table
 * or ORDER BY direction — because the planner must know those before it can plan. That
 * hole is closed by the whitelist in product.schema.ts: the user picks a *key*, and the
 * server supplies the SQL. See SORT_WHITELIST.
 */

const PRODUCT_COLUMNS = `
  p.id, p.sku, p.title, p.slug, p.description, p.price, p.compare_at_price,
  p.stock, p.image_url, p.category_id, c.name AS category_name,
  p.rating_avg, p.rating_count, p.is_active, p.created_at, p.updated_at
`;

/**
 * InnoDB's FULLTEXT index ignores tokens shorter than `innodb_ft_min_token_size` (3 by
 * default), so a search for "tv" or "5g" against MATCH...AGAINST returns nothing at all —
 * not "no results", but a silently empty index lookup. Below that threshold we fall back to
 * LIKE, which is a table scan but is *correct*, and at two characters the user is at the
 * start of a type-ahead anyway. Correct-and-slow beats fast-and-wrong.
 */
const FT_MIN_TOKEN = 3;

/**
 * Boolean-mode FULLTEXT has its own operator syntax (`+ - * " ( ) ~ < > @`). Passing raw
 * user text through means a query of `wireless (` is a *syntax error*, i.e. a 500 on a
 * perfectly ordinary keystroke. Stripping the operators makes the term inert.
 *
 * Note this is not a security control — the value is still a bound parameter, so injection
 * is impossible either way. It is purely about not letting the user's punctuation be
 * interpreted as a query language they did not know they were writing.
 *
 * The trailing `*` gives prefix matching, so "head" finds "headphones" — which is what a
 * user typing into a search box expects.
 */
function toBooleanModeQuery(input: string): string {
  const cleaned = input.replace(/[+\-><()~*"@]/g, ' ').trim();
  return cleaned
    .split(/\s+/)
    .filter(Boolean)
    .map((term) => `+${term}*`)
    .join(' ');
}

interface WhereClause {
  sql: string;
  params: SqlParams;
}

function buildFilters(input: ProductQueryInput): WhereClause {
  // Always start from is_active: soft-deleted products must never surface in the storefront.
  const conditions: string[] = ['p.is_active = 1'];
  const params: SqlParams = [];

  if (input.q) {
    if (input.q.length >= FT_MIN_TOKEN) {
      conditions.push('MATCH(p.title, p.description) AGAINST (? IN BOOLEAN MODE)');
      params.push(toBooleanModeQuery(input.q));
    } else {
      conditions.push('p.title LIKE ?');
      params.push(`%${input.q}%`);
    }
  }

  if (input.category) {
    // Filter by the category *slug* (what the URL carries) with a subquery rather than
    // making the caller resolve an id first — one round trip instead of two, and the
    // uq_categories_slug index makes the subquery a single-row lookup.
    conditions.push('p.category_id = (SELECT id FROM categories WHERE slug = ?)');
    params.push(input.category);
  }

  if (input.minPrice !== undefined) {
    conditions.push('p.price >= ?');
    params.push(input.minPrice);
  }

  if (input.maxPrice !== undefined) {
    conditions.push('p.price <= ?');
    params.push(input.maxPrice);
  }

  if (input.minRating !== undefined) {
    conditions.push('p.rating_avg >= ?');
    params.push(input.minRating);
  }

  if (input.inStock) {
    conditions.push('p.stock > 0');
  }

  return { sql: conditions.join(' AND '), params };
}

/*
 * ============================================================================
 * THE N+1 PROBLEM (the question that always gets asked)
 * ============================================================================
 *
 * The obvious way to build this page is:
 *
 *     const products = await query('SELECT ... LIMIT 12');          // 1 query
 *     for (const p of products) {
 *       p.gallery = await query('SELECT url FROM product_images WHERE product_id = ?', [p.id]);
 *     }                                                             // + 12 queries
 *
 * That is 1 + N queries for one page. It looks harmless locally, where the database is on
 * loopback and each round trip costs 0.2ms. In production the database is across a network:
 * at 2ms of latency, those 12 extra round trips add 24ms — and the failure mode is that it
 * scales with the page size, so `?pageSize=100` quietly becomes 101 queries and a 200ms
 * endpoint. It is the single most common cause of "the API got slow and nobody changed
 * anything" — someone raised a page size, or a list grew.
 *
 * The fix is not caching. It is to stop issuing queries in a loop:
 *
 *   1. ONE query for the page of products (with the count folded in — see below).
 *   2. ONE query for the images of *all* the products on that page, `WHERE product_id IN
 *      (...)`, grouped into a Map in memory.
 *
 * Two queries, constant, regardless of page size. The IN-list is built from ids we just
 * read out of our own database (never from user input), and even so they are bound as
 * placeholders, not interpolated.
 *
 * The count is the same trap wearing a different hat: a separate `SELECT COUNT(*)` would
 * re-run the whole WHERE clause — including the FULLTEXT match — a second time. Instead
 * `COUNT(*) OVER()` is a window function evaluated over the full result set *before* LIMIT
 * is applied, so the total rides along on every row of the page we already fetched. One
 * scan, one round trip, exact total.
 */
export async function listProducts(input: ProductQueryInput): Promise<Paginated<Product>> {
  const { sql: where, params } = buildFilters(input);
  // The user's `sort` is a *key*; this is the server's own SQL. Never the user's text.
  const orderBy = SORT_WHITELIST[input.sort] ?? SORT_WHITELIST.newest;
  const offset = offsetOf(input.page, input.pageSize);

  const rows = await query<ProductRowWithCount>(
    `SELECT ${PRODUCT_COLUMNS}, COUNT(*) OVER() AS total_count
       FROM products p
       JOIN categories c ON c.id = p.category_id
      WHERE ${where}
      ORDER BY ${orderBy}
      LIMIT ? OFFSET ?`,
    [...params, input.pageSize, offset],
  );

  const total = rows[0]?.total_count ?? 0;
  const galleries = await loadGalleries(rows.map((row) => row.id));

  return {
    items: rows.map((row) => toProduct(row, galleries.get(row.id) ?? [])),
    meta: buildMeta(input.page, input.pageSize, total),
  };
}

interface ImageRow extends RowDataPacket {
  product_id: number;
  url: string;
}

/** The "+1" of the N+1, collapsed into a single batched query. */
async function loadGalleries(productIds: number[]): Promise<Map<number, string[]>> {
  const galleries = new Map<number, string[]>();
  if (productIds.length === 0) return galleries;

  // One placeholder per id. `IN (?)` with an array also works in mysql2, but being explicit
  // keeps the query shape obvious and the statement cacheable per page size.
  const placeholders = productIds.map(() => '?').join(', ');

  const rows = await query<ImageRow>(
    `SELECT product_id, url
       FROM product_images
      WHERE product_id IN (${placeholders})
      ORDER BY product_id, position`,
    productIds,
  );

  for (const row of rows) {
    const existing = galleries.get(row.product_id);
    if (existing) existing.push(row.url);
    else galleries.set(row.product_id, [row.url]);
  }

  return galleries;
}

export async function getProductBySlug(slug: string): Promise<Product> {
  const rows = await query<ProductRow>(
    `SELECT ${PRODUCT_COLUMNS}
       FROM products p
       JOIN categories c ON c.id = p.category_id
      WHERE p.slug = ? AND p.is_active = 1
      LIMIT 1`,
    [slug],
  );

  const row = rows[0];
  if (!row) {
    throw new AppError(404, 'NOT_FOUND', 'Product not found.');
  }

  const galleries = await loadGalleries([row.id]);
  return toProduct(row, galleries.get(row.id) ?? []);
}

/** Admin reads (and the review service) need the row even when it is soft-deleted. */
export async function getProductById(id: number, includeInactive = false): Promise<Product> {
  const rows = await query<ProductRow>(
    `SELECT ${PRODUCT_COLUMNS}
       FROM products p
       JOIN categories c ON c.id = p.category_id
      WHERE p.id = ? ${includeInactive ? '' : 'AND p.is_active = 1'}
      LIMIT 1`,
    [id],
  );

  const row = rows[0];
  if (!row) {
    throw new AppError(404, 'NOT_FOUND', 'Product not found.');
  }

  const galleries = await loadGalleries([row.id]);
  return toProduct(row, galleries.get(row.id) ?? []);
}

/** "You might also like": same category, best rated, never the product you are looking at. */
export async function getRelatedProducts(id: number, limit = 4): Promise<Product[]> {
  const rows = await query<ProductRow>(
    `SELECT ${PRODUCT_COLUMNS}
       FROM products p
       JOIN categories c ON c.id = p.category_id
      WHERE p.is_active = 1
        AND p.id <> ?
        AND p.category_id = (SELECT category_id FROM products WHERE id = ?)
      ORDER BY p.rating_avg DESC, p.rating_count DESC, p.id DESC
      LIMIT ?`,
    [id, id, limit],
  );

  const galleries = await loadGalleries(rows.map((row) => row.id));
  return rows.map((row) => toProduct(row, galleries.get(row.id) ?? []));
}

/* ------------------------------------------------------------------ */
/* Admin writes                                                        */
/* ------------------------------------------------------------------ */

export async function createProduct(input: CreateProductInput): Promise<Product> {
  const slug = await uniqueSlug(slugify(input.title));

  const result = await execute(
    `INSERT INTO products
       (sku, title, slug, description, price, compare_at_price, stock, image_url, category_id, is_active)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      input.sku,
      input.title,
      slug,
      input.description,
      input.price,
      input.compareAtPrice ?? null,
      input.stock,
      input.imageUrl,
      input.categoryId,
      input.isActive,
    ],
  );

  return getProductById(result.insertId, true);
}

/**
 * Builds the SET clause from only the keys the client actually sent.
 *
 * The column names come from this hard-coded map, never from `Object.keys(input)` — that
 * would be a mass-assignment hole (a client could send `{"rating_avg": 5}` or
 * `{"role": "admin"}` on a different entity and have it written straight through). zod has
 * already stripped unknown keys, and this map is the second lock on the same door.
 */
const UPDATABLE_COLUMNS: Record<keyof UpdateProductInput, string> = {
  sku: 'sku',
  title: 'title',
  description: 'description',
  price: 'price',
  compareAtPrice: 'compare_at_price',
  stock: 'stock',
  categoryId: 'category_id',
  imageUrl: 'image_url',
  isActive: 'is_active',
};

export async function updateProduct(id: number, input: UpdateProductInput): Promise<Product> {
  const existing = await getProductById(id, true);

  const nextPrice = input.price ?? existing.price;
  const nextCompareAt =
    input.compareAtPrice === undefined ? existing.compareAtPrice : input.compareAtPrice;

  // The cross-field rule the PATCH schema could not enforce on its own (it only sees the
  // delta, not the resulting row).
  if (nextCompareAt !== null && nextCompareAt !== undefined && nextCompareAt <= nextPrice) {
    throw new AppError(422, 'VALIDATION_ERROR', 'The submitted data is invalid.', {
      compareAtPrice: ['Compare-at price must be higher than the price'],
    });
  }

  const assignments: string[] = [];
  const params: SqlParams = [];

  for (const [key, column] of Object.entries(UPDATABLE_COLUMNS)) {
    const value = input[key as keyof UpdateProductInput];
    if (value === undefined) continue;
    assignments.push(`${column} = ?`);
    params.push(value);
  }

  // Retitling changes the public URL. Regenerating the slug keeps them consistent; a real
  // storefront would also keep the old slug alive as a 301 so existing links and SEO do not
  // break. Called out because "we renamed a product and lost its Google ranking" is a very
  // expensive lesson to learn in production.
  if (input.title) {
    assignments.push('slug = ?');
    params.push(await uniqueSlug(slugify(input.title), id));
  }

  if (assignments.length > 0) {
    params.push(id);
    await execute(`UPDATE products SET ${assignments.join(', ')} WHERE id = ?`, params);
  }

  return getProductById(id, true);
}

/**
 * SOFT DELETE — and the reason is not "just in case", it is referential integrity with the
 * past.
 *
 * `order_items` points at `products.id` forever: every invoice ever issued references the
 * row. A hard DELETE has three possible outcomes, and all of them are bad:
 *   - The FK is RESTRICT (ours), so the delete simply *fails* the moment anyone has bought
 *     the product — which, for any product worth removing, is always.
 *   - The FK is CASCADE, and you have just deleted line items out of historical orders.
 *     Revenue reports change retroactively. Customers' order pages lose rows.
 *   - The FK is SET NULL, and you now have order lines pointing at nothing.
 *
 * Setting `is_active = 0` says the true thing: "this is no longer for sale", not "this never
 * existed". The catalogue queries all filter on it, so the product vanishes from the store;
 * the order history still resolves; and an accidental delist is one UPDATE away from being
 * undone. The cost is that every read path must remember the filter — which is why
 * `p.is_active = 1` is the first condition in buildFilters, not an afterthought.
 */
export async function softDeleteProduct(id: number): Promise<void> {
  const result = await execute(`UPDATE products SET is_active = 0 WHERE id = ?`, [id]);

  if (result.affectedRows === 0) {
    throw new AppError(404, 'NOT_FOUND', 'Product not found.');
  }
}

interface SlugRow extends RowDataPacket {
  slug: string;
}

/**
 * `slug` is UNIQUE, and two products called "Classic Tee" are entirely plausible. Rather
 * than letting the insert fail with a 409 the admin cannot act on, we suffix a counter.
 *
 * This has a benign race (two admins creating "Classic Tee" simultaneously could both land
 * on `classic-tee-2`) — the UNIQUE index still catches it, and the loser gets a 409. That is
 * the right split: the index guarantees correctness, this loop just makes the common case
 * pleasant.
 */
async function uniqueSlug(base: string, excludeId?: number): Promise<string> {
  const rows = await query<SlugRow>(
    `SELECT slug FROM products WHERE slug = ? OR slug LIKE ? ${excludeId ? 'AND id <> ?' : ''}`,
    excludeId ? [base, `${base}-%`, excludeId] : [base, `${base}-%`],
  );

  const taken = new Set(rows.map((row) => row.slug));
  if (!taken.has(base)) return base;

  let suffix = 2;
  while (taken.has(`${base}-${suffix}`)) suffix += 1;
  return `${base}-${suffix}`;
}
