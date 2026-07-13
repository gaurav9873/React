import { api } from '@/lib/apiClient';
import type { Category, PaginationMeta, Product, ProductQuery } from '@/types/api';

/**
 * The transport layer for the catalogue. Deliberately dumb: it knows about URLs and
 * shapes, and nothing about React, caching or components.
 *
 * Keeping it framework-free is what makes the hooks testable — a test can stub these
 * four functions without standing up a QueryClient, and a future move from axios to
 * fetch touches this file and nothing else.
 */

export const DEFAULT_PAGE_SIZE = 12;

/** The values the server would apply anyway. Sending them explicitly is pure noise. */
const DEFAULTS = {
  sort: 'newest',
  page: 1,
  pageSize: DEFAULT_PAGE_SIZE,
} as const;

/**
 * Drop everything that is empty, undefined, or already the server's default.
 *
 * This is not cosmetic — it is a CACHE CORRECTNESS concern. React Query hashes the query
 * key structurally, so `{ q: '' }` and `{}` are two DIFFERENT cache entries that describe
 * the identical result set. Without canonicalisation, clearing the search box (q: 'abc'
 * -> q: '') mints a brand-new key, misses the cache that already holds exactly this data,
 * and fires a redundant request that blanks the grid. Same story for `page: 1` vs no page.
 *
 * The rule: ONE canonical representation per logical request. Canonicalise once, here, at
 * the boundary — never leave it to each call site to remember.
 */
export function canonicalizeQuery(query: ProductQuery): ProductQuery {
  const canonical: ProductQuery = {};

  const q = query.q?.trim();
  if (q) canonical.q = q;
  if (query.category) canonical.category = query.category;
  // `!= null` rather than truthiness: `minPrice: 0` is a legitimate filter value that a
  // truthiness check would silently swallow. Same trap as `minRating: 0`.
  if (query.minPrice != null) canonical.minPrice = query.minPrice;
  if (query.maxPrice != null) canonical.maxPrice = query.maxPrice;
  if (query.minRating != null && query.minRating > 0) canonical.minRating = query.minRating;
  // Only `true` is a filter. `inStock=false` means "do not filter", which is the default.
  if (query.inStock) canonical.inStock = true;
  if (query.sort && query.sort !== DEFAULTS.sort) canonical.sort = query.sort;
  if (query.page && query.page !== DEFAULTS.page) canonical.page = query.page;
  if (query.pageSize && query.pageSize !== DEFAULTS.pageSize) {
    canonical.pageSize = query.pageSize;
  }

  return canonical;
}

/**
 * Object key order is insertion order in JS, so `{a, b}` and `{b, a}` would serialise to
 * different strings. Building the string from a FIXED field list makes the URL stable
 * regardless of how the caller happened to construct the object — which keeps the HTTP
 * cache, the server logs and any CDN key stable too.
 */
function toSearchParams(query: ProductQuery): URLSearchParams {
  const canonical = canonicalizeQuery(query);
  const params = new URLSearchParams();

  const order: Array<keyof ProductQuery> = [
    'q',
    'category',
    'minPrice',
    'maxPrice',
    'minRating',
    'inStock',
    'sort',
    'page',
    'pageSize',
  ];

  for (const field of order) {
    const value = canonical[field];
    if (value === undefined) continue;
    params.set(field, String(value));
  }

  return params;
}

function withQueryString(path: string, query: ProductQuery): string {
  const qs = toSearchParams(query).toString();
  return qs ? `${path}?${qs}` : path;
}

/* ------------------------------------------------------------------ */
/* Endpoints                                                           */
/* ------------------------------------------------------------------ */

export async function fetchProducts(
  query: ProductQuery,
  signal?: AbortSignal,
): Promise<{ items: Product[]; meta: PaginationMeta }> {
  // Threading React Query's `signal` through means a superseded request (the user typed
  // another character) is actually aborted on the wire, not merely ignored on arrival.
  return api.getPage<Product>(withQueryString('/products', query), { signal });
}

export async function fetchProductBySlug(
  slug: string,
  signal?: AbortSignal,
): Promise<Product> {
  // The detail route is keyed by SLUG, not id: the slug is what appears in the URL, so
  // fetching by it means the page can render straight from the route param with no
  // id-lookup round-trip first.
  return api.get<Product>(`/products/${encodeURIComponent(slug)}`, { signal });
}

export async function fetchRelated(id: number, signal?: AbortSignal): Promise<Product[]> {
  return api.get<Product[]>(`/products/${id}/related`, { signal });
}

export async function fetchCategories(signal?: AbortSignal): Promise<Category[]> {
  return api.get<Category[]>('/categories', { signal });
}
