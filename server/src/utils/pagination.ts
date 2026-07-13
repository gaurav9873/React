import type { PaginationMeta } from '../types/api.ts';

export const DEFAULT_PAGE_SIZE = 12;
/**
 * A hard ceiling, enforced in the zod schemas too. Without it, `?pageSize=100000` is a
 * free denial-of-service: one request that makes MySQL materialise the whole catalogue
 * and Node serialise it to JSON.
 */
export const MAX_PAGE_SIZE = 100;

export function buildMeta(page: number, pageSize: number, total: number): PaginationMeta {
  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  return {
    page,
    pageSize,
    total,
    totalPages,
    // Computed server-side so the client never has to do this arithmetic (and never gets
    // it subtly wrong on the last page, which is where infinite scroll usually breaks).
    hasNextPage: page < totalPages,
  };
}

/** OFFSET pagination. Fine at this scale; see the README note on why keyset wins at 1M rows. */
export function offsetOf(page: number, pageSize: number): number {
  return (page - 1) * pageSize;
}
