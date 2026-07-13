import type { RowDataPacket } from 'mysql2/promise';
import type { Product } from '../../types/api.ts';

export interface ProductRow extends RowDataPacket {
  id: number;
  sku: string;
  title: string;
  slug: string;
  description: string;
  price: number;
  compare_at_price: number | null;
  stock: number;
  image_url: string;
  category_id: number;
  category_name: string;
  rating_avg: number;
  rating_count: number;
  is_active: number;
  created_at: Date;
  updated_at: Date;
}

/** The list query adds this via COUNT(*) OVER() — see product.service.ts. */
export interface ProductRowWithCount extends ProductRow {
  total_count: number;
}

export function toProduct(row: ProductRow, gallery: string[] = []): Product {
  return {
    id: row.id,
    sku: row.sku,
    title: row.title,
    slug: row.slug,
    description: row.description,
    // `decimalNumbers: true` on the pool already gives us numbers here; Number() is belt and
    // braces so a driver-config change can never leak a string into a `number` field and
    // turn `price * qty` into string concatenation on the client.
    price: Number(row.price),
    compareAtPrice: row.compare_at_price === null ? null : Number(row.compare_at_price),
    stock: row.stock,
    imageUrl: row.image_url,
    gallery,
    categoryId: row.category_id,
    categoryName: row.category_name,
    ratingAvg: Number(row.rating_avg),
    ratingCount: row.rating_count,
    // MySQL BOOLEAN is TINYINT(1): it arrives as 0/1, not false/true. Forgetting this is how
    // `if (product.is_active)` ends up true for an inactive product.
    isActive: Boolean(row.is_active),
    createdAt: row.created_at.toISOString(),
    updatedAt: row.updated_at.toISOString(),
  };
}
