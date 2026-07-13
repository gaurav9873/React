/**
 * The single source of truth for the HTTP contract between the React app and the
 * Express/MySQL API. The server mirrors these shapes; if you change one, change both.
 *
 * Convention: every endpoint returns an `ApiEnvelope`. Success => { data }.
 * Failure => { error: { code, message, details? } } with a matching HTTP status.
 * A single envelope means the frontend has exactly one place that unwraps responses
 * (see `src/lib/apiClient.ts`) instead of a bespoke shape per endpoint.
 */

/* ------------------------------------------------------------------ */
/* Envelope + errors                                                   */
/* ------------------------------------------------------------------ */

export interface ApiSuccess<T> {
  data: T;
  meta?: PaginationMeta;
}

export interface ApiErrorBody {
  error: {
    /** Machine-readable, stable across releases. UI branches on this, not on `message`. */
    code: ApiErrorCode;
    /** Human-readable, safe to show to a user. */
    message: string;
    /** Field-level validation errors, keyed by form field name. */
    details?: Record<string, string[]>;
  };
}

export type ApiErrorCode =
  | 'VALIDATION_ERROR'
  | 'UNAUTHENTICATED'
  | 'TOKEN_EXPIRED'
  | 'FORBIDDEN'
  | 'NOT_FOUND'
  | 'CONFLICT'
  | 'OUT_OF_STOCK'
  | 'RATE_LIMITED'
  | 'PAYLOAD_TOO_LARGE'
  | 'INTERNAL_ERROR';

export interface PaginationMeta {
  page: number;
  pageSize: number;
  total: number;
  totalPages: number;
  hasNextPage: boolean;
}

/** A page of results plus its cursor info — used by pagination *and* infinite scroll. */
export interface Paginated<T> {
  items: T[];
  meta: PaginationMeta;
}

/* ------------------------------------------------------------------ */
/* Domain models                                                       */
/* ------------------------------------------------------------------ */

export type UserRole = 'customer' | 'admin';

export interface User {
  id: number;
  name: string;
  email: string;
  role: UserRole;
  avatarUrl: string | null;
  createdAt: string;
}

export interface Category {
  id: number;
  name: string;
  slug: string;
  productCount?: number;
}

export interface Product {
  id: number;
  sku: string;
  title: string;
  slug: string;
  description: string;
  /** Rupees/dollars as a number. The DB stores DECIMAL(10,2); the API sends a JS number. */
  price: number;
  /** Original price when the product is discounted, else null. */
  compareAtPrice: number | null;
  stock: number;
  imageUrl: string;
  gallery: string[];
  categoryId: number;
  categoryName: string;
  ratingAvg: number;
  ratingCount: number;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface Review {
  id: number;
  productId: number;
  userId: number;
  userName: string;
  userAvatarUrl: string | null;
  rating: number;
  comment: string;
  createdAt: string;
}

export interface CartItem {
  productId: number;
  title: string;
  slug: string;
  price: number;
  imageUrl: string;
  /** Live stock at read time — the cart page uses it to cap the quantity stepper. */
  stock: number;
  quantity: number;
}

export interface Cart {
  items: CartItem[];
  subtotal: number;
  itemCount: number;
}

export type OrderStatus = 'pending' | 'paid' | 'shipped' | 'delivered' | 'cancelled';

export interface OrderItem {
  productId: number;
  /** Title + price are snapshotted at purchase time: an order must not mutate when
   *  the catalogue does. This is a classic "why not just join?" interview question. */
  title: string;
  unitPrice: number;
  quantity: number;
  imageUrl: string;
}

export interface Order {
  id: number;
  orderNumber: string;
  userId: number;
  status: OrderStatus;
  items: OrderItem[];
  subtotal: number;
  shipping: number;
  tax: number;
  total: number;
  shippingAddress: Address;
  createdAt: string;
}

export interface Address {
  fullName: string;
  line1: string;
  line2?: string;
  city: string;
  state: string;
  postalCode: string;
  country: string;
  phone: string;
}

/* ------------------------------------------------------------------ */
/* Request payloads                                                    */
/* ------------------------------------------------------------------ */

export interface LoginPayload {
  email: string;
  password: string;
}

export interface RegisterPayload {
  name: string;
  email: string;
  password: string;
}

/** Access token in the JSON body (kept in memory), refresh token in an httpOnly cookie. */
export interface AuthResponse {
  user: User;
  accessToken: string;
  expiresIn: number;
}

export type ProductSort =
  | 'newest'
  | 'price_asc'
  | 'price_desc'
  | 'rating_desc'
  | 'title_asc';

/** Every field is optional — this maps 1:1 onto the URL query string, which is the
 *  single source of truth for the catalogue's search/filter/sort/page state. */
export interface ProductQuery {
  q?: string;
  category?: string;
  minPrice?: number;
  maxPrice?: number;
  minRating?: number;
  inStock?: boolean;
  sort?: ProductSort;
  page?: number;
  pageSize?: number;
}

export interface UpsertProductPayload {
  sku: string;
  title: string;
  description: string;
  price: number;
  compareAtPrice?: number | null;
  stock: number;
  categoryId: number;
  imageUrl: string;
  isActive: boolean;
}

export interface CheckoutPayload {
  /** Note the absence of any price. The server recomputes every number that touches money. */
  items: Array<{ productId: number; quantity: number }>;
  shippingAddress: Address;
  /**
   * One UUID per checkout ATTEMPT, resent unchanged on every retry of that attempt. The
   * server enforces UNIQUE (user_id, idempotency_key), so a replayed request returns the
   * ORIGINAL order rather than placing a second one — which is what stops a lost response
   * plus an impatient second tap from charging the customer twice.
   *
   * Attached by `useCheckout`, not by the caller.
   */
  idempotencyKey?: string;
}
