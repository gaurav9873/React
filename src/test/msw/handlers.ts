import { http, HttpResponse } from 'msw';
import type { Category, PaginationMeta, Product } from '@/types/api';

/**
 * MSW intercepts at the NETWORK layer (a Service Worker in the browser, a request
 * interceptor in Node), not at the module layer.
 *
 * That distinction is the whole argument for it, and it is worth being able to make:
 *
 *   vi.mock('@/lib/apiClient')  — replaces our own module. The test now proves that the
 *   component calls a function we invented, with arguments we invented. It would keep
 *   passing after someone breaks the axios interceptor, changes the URL, or ships a
 *   response shape the server never sends. It tests the mock.
 *
 *   MSW — leaves apiClient, axios, the interceptors and the envelope-unwrapping entirely
 *   alone, and answers the real HTTP request with a real HTTP response. The test exercises
 *   the actual code path a user's browser will take. Only the server is fake.
 *
 * The same handlers can then be reused in Storybook and in a browser E2E run, which means
 * one definition of "what the API returns" instead of three that quietly disagree.
 */

export const testCategories: Category[] = [
  { id: 1, name: 'Electronics', slug: 'electronics', productCount: 2 },
  { id: 2, name: 'Home & Kitchen', slug: 'home-kitchen', productCount: 1 },
];

export const testProducts: Product[] = [
  {
    id: 1,
    sku: 'ELEC-001',
    title: 'Aurora Mechanical Keyboard',
    slug: 'aurora-mechanical-keyboard',
    description: 'A hot-swappable mechanical keyboard with per-key RGB.',
    price: 6500,
    compareAtPrice: 8000,
    stock: 12,
    imageUrl: 'https://picsum.photos/seed/ELEC-001/600/600',
    gallery: [],
    categoryId: 1,
    categoryName: 'Electronics',
    ratingAvg: 4.6,
    ratingCount: 34,
    isActive: true,
    createdAt: '2026-01-02T00:00:00.000Z',
    updatedAt: '2026-01-02T00:00:00.000Z',
  },
  {
    id: 2,
    sku: 'ELEC-002',
    title: 'Nimbus Wireless Mouse',
    slug: 'nimbus-wireless-mouse',
    description: 'A 4000 DPI wireless mouse with a 70-hour battery.',
    price: 2200,
    compareAtPrice: null,
    // Deliberately zero — the out-of-stock path is a real branch and needs a fixture.
    stock: 0,
    imageUrl: 'https://picsum.photos/seed/ELEC-002/600/600',
    gallery: [],
    categoryId: 1,
    categoryName: 'Electronics',
    ratingAvg: 4.1,
    ratingCount: 8,
    isActive: true,
    createdAt: '2026-01-03T00:00:00.000Z',
    updatedAt: '2026-01-03T00:00:00.000Z',
  },
  {
    id: 3,
    sku: 'HOME-001',
    title: 'Terracotta Pour-Over Set',
    slug: 'terracotta-pour-over-set',
    description: 'A hand-thrown ceramic pour-over dripper and carafe.',
    price: 1800,
    compareAtPrice: null,
    stock: 5,
    imageUrl: 'https://picsum.photos/seed/HOME-001/600/600',
    gallery: [],
    categoryId: 2,
    categoryName: 'Home & Kitchen',
    ratingAvg: 4.9,
    ratingCount: 51,
    isActive: true,
    createdAt: '2026-01-04T00:00:00.000Z',
    updatedAt: '2026-01-04T00:00:00.000Z',
  },
];

const meta = (items: Product[], page = 1, pageSize = 12): PaginationMeta => ({
  page,
  pageSize,
  total: items.length,
  totalPages: Math.max(1, Math.ceil(items.length / pageSize)),
  hasNextPage: page * pageSize < items.length,
});

export const handlers = [
  http.get('/api/categories', () => HttpResponse.json({ data: testCategories })),

  // Mirrors the real endpoint's search + filter + sort semantics closely enough that a
  // test can assert on them. A mock that ignores the query string would let a broken
  // filter pass its own test.
  http.get('/api/products', ({ request }) => {
    const url = new URL(request.url, 'http://localhost');
    const q = url.searchParams.get('q')?.toLowerCase();
    const category = url.searchParams.get('category');
    const sort = url.searchParams.get('sort');

    let items = [...testProducts];

    if (q) {
      items = items.filter(
        (p) => p.title.toLowerCase().includes(q) || p.description.toLowerCase().includes(q),
      );
    }
    if (category) {
      items = items.filter((p) => p.categoryName.toLowerCase().replace(/\s|&/g, '') === category.replace(/-/g, ''));
    }
    if (sort === 'price_asc') items.sort((a, b) => a.price - b.price);
    if (sort === 'price_desc') items.sort((a, b) => b.price - a.price);
    if (sort === 'rating_desc') items.sort((a, b) => b.ratingAvg - a.ratingAvg);

    return HttpResponse.json({ data: items, meta: meta(items) });
  }),

  http.get('/api/products/:slug', ({ params }) => {
    const found = testProducts.find((p) => p.slug === params.slug);
    if (!found) {
      return HttpResponse.json(
        { error: { code: 'NOT_FOUND', message: 'Product not found' } },
        { status: 404 },
      );
    }
    return HttpResponse.json({ data: found });
  }),

  http.get('/api/products/:id/related', () =>
    HttpResponse.json({ data: testProducts.slice(0, 2) }),
  ),

  http.get('/api/products/:id/reviews', () =>
    HttpResponse.json({ data: [], meta: meta([], 1, 5) }),
  ),

  // No refresh cookie in a fresh test environment — so the app's boot-time refresh must
  // resolve to "logged out", not hang or explode. Modelling the UNHAPPY path in the
  // default handlers is deliberate: the logged-out state is the one most tests want.
  http.post('/api/auth/refresh', () =>
    HttpResponse.json(
      { error: { code: 'UNAUTHENTICATED', message: 'No refresh token' } },
      { status: 401 },
    ),
  ),
];
