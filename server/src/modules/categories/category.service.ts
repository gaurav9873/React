import type { RowDataPacket } from 'mysql2/promise';
import { query } from '../../config/db.ts';
import type { Category } from '../../types/api.ts';

interface CategoryRow extends RowDataPacket {
  id: number;
  name: string;
  slug: string;
  product_count: number;
}

/**
 * The filter sidebar wants "Audio (12)" — the name *and* how many products it would show.
 *
 * The N+1 version of this is a `SELECT COUNT(*)` per category. Instead, one LEFT JOIN with
 * a GROUP BY does the whole thing in a single scan.
 *
 * Two details that are easy to get wrong:
 *   - LEFT, not INNER: an empty category must still appear (with a count of 0), otherwise
 *     it silently vanishes from the sidebar the moment its last product is delisted.
 *   - `p.is_active = 1` sits in the JOIN's ON clause, not in WHERE. In a WHERE clause it
 *     would filter out the NULL rows the LEFT JOIN produces for empty categories, silently
 *     turning the LEFT JOIN back into an INNER JOIN — the classic LEFT JOIN gotcha.
 */
export async function listCategories(): Promise<Category[]> {
  const rows = await query<CategoryRow>(
    `SELECT c.id, c.name, c.slug, COUNT(p.id) AS product_count
       FROM categories c
       LEFT JOIN products p ON p.category_id = c.id AND p.is_active = 1
      GROUP BY c.id, c.name, c.slug
      ORDER BY c.name ASC`,
  );

  return rows.map((row) => ({
    id: row.id,
    name: row.name,
    slug: row.slug,
    productCount: Number(row.product_count),
  }));
}
