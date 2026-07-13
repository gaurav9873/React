import type { ProductQuery } from '@/types/api';

/**
 * A centralised, hierarchical query-key factory.
 *
 * Why not just write `useQuery({ queryKey: ['products', page, q] })` inline? Because
 * cache invalidation is prefix-based: `invalidateQueries({ queryKey: ['products'] })`
 * matches every key that STARTS WITH `['products']`. That only works if the keys are
 * built consistently. Inline keys drift — one file writes `['product', id]`, another
 * writes `['products', 'detail', id]` — and then a mutation silently fails to refresh
 * half the screen. Centralising them makes the hierarchy an enforced contract:
 *
 *   ['products']                        -> everything product-related
 *   ['products', 'list']                -> every list, any filter
 *   ['products', 'list', { ...filters}] -> one specific filtered list
 *   ['products', 'detail', slug]        -> one product
 *
 * So after editing a product in the admin panel, invalidating `keys.products.all`
 * refreshes the catalogue, the detail page, and the admin table in one call.
 */
export const keys = {
  products: {
    all: ['products'] as const,
    lists: () => [...keys.products.all, 'list'] as const,
    list: (filters: ProductQuery) => [...keys.products.lists(), filters] as const,
    infinite: (filters: ProductQuery) =>
      [...keys.products.all, 'infinite', filters] as const,
    details: () => [...keys.products.all, 'detail'] as const,
    detail: (slug: string) => [...keys.products.details(), slug] as const,
    related: (id: number) => [...keys.products.all, 'related', id] as const,
  },
  categories: {
    all: ['categories'] as const,
  },
  reviews: {
    all: ['reviews'] as const,
    forProduct: (productId: number) => [...keys.reviews.all, productId] as const,
  },
  orders: {
    all: ['orders'] as const,
    lists: () => [...keys.orders.all, 'list'] as const,
    detail: (id: number) => [...keys.orders.all, 'detail', id] as const,
  },
  auth: {
    me: ['auth', 'me'] as const,
  },
} as const;
