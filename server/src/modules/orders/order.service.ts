import { randomBytes } from 'node:crypto';
import type { RowDataPacket } from 'mysql2/promise';
import { execute, query, withTransaction } from '../../config/db.ts';
import { AppError } from '../../middleware/errorHandler.ts';
import type { Address, Order, OrderItem, OrderStatus, Paginated, UserRole } from '../../types/api.ts';
import { calculateTotals } from '../../utils/money.ts';
import { buildMeta, offsetOf } from '../../utils/pagination.ts';
import type { CheckoutInput, OrderQueryInput, UpdateStatusInput } from './order.schema.ts';

interface OrderRow extends RowDataPacket {
  id: number;
  order_number: string;
  user_id: number;
  status: OrderStatus;
  subtotal: number;
  shipping: number;
  tax: number;
  total: number;
  // MySQL's JSON type comes back already parsed by mysql2 — it is an object, not a string.
  shipping_address: Address;
  created_at: Date;
  total_count: number;
}

interface OrderItemRow extends RowDataPacket {
  order_id: number;
  product_id: number;
  title: string;
  unit_price: number;
  image_url: string;
  quantity: number;
}

interface LockedProductRow extends RowDataPacket {
  id: number;
  title: string;
  price: number;
  stock: number;
  image_url: string;
  is_active: number;
}

/**
 * Human-facing, unguessable, and unique. Random rather than sequential precisely so that
 * knowing your own order number tells you nothing about anyone else's — see the IDOR note
 * on `getOrderById`.
 */
function generateOrderNumber(): string {
  const date = new Date().toISOString().slice(0, 10).replace(/-/g, '');
  return `SS-${date}-${randomBytes(3).toString('hex').toUpperCase()}`;
}

/*
 * ============================================================================
 * CHECKOUT — the two hardest questions in the codebase, in one function.
 * ============================================================================
 *
 * --- (1) THE RACE CONDITION: two shoppers, one unit left. ---
 *
 * Consider the intuitive implementation, with no transaction and no locking:
 *
 *      A: SELECT stock FROM products WHERE id = 7    -> 1     "great, it's in stock"
 *      B: SELECT stock FROM products WHERE id = 7    -> 1     "great, it's in stock"
 *      A: UPDATE products SET stock = 0 WHERE id = 7           (1 - 1)
 *      B: UPDATE products SET stock = 0 WHERE id = 7           (1 - 1, again)
 *      A: INSERT order ...                                     both orders confirmed
 *      B: INSERT order ...
 *
 * Both customers were charged for the last unit. This is a TOCTOU bug — time-of-check to
 * time-of-use — and it is not rare or theoretical: it is *guaranteed* to happen the moment
 * two people click "Buy" on a low-stock item within the same few milliseconds, which on any
 * flash sale is continuously. It cannot be fixed by checking harder, or by checking again
 * just before the write, because there is always a gap between the check and the write, and
 * that gap is where the other transaction lives.
 *
 * `SELECT ... FOR UPDATE` closes the gap by taking an exclusive row lock:
 *
 *      A: BEGIN; SELECT stock ... FOR UPDATE  -> 1, row 7 now LOCKED by A
 *      B: BEGIN; SELECT stock ... FOR UPDATE  -> ***blocks***, waiting for A
 *      A: stock >= 1, UPDATE stock = 0, INSERT order, COMMIT; lock released
 *      B: ...unblocks, and now reads stock = 0  -> 409 OUT_OF_STOCK. Correct.
 *
 * The read and the write become one indivisible unit: B cannot observe the world between
 * A's check and A's decrement, because B is not allowed to look until A has finished. A
 * plain SELECT would *not* do this — under InnoDB's default REPEATABLE READ, a plain SELECT
 * is a non-locking snapshot read, so it would happily return the stale value 1 to B while A
 * was mid-flight. The `FOR UPDATE` is the entire point; without it the transaction gives
 * you atomicity but not the *isolation* this needs.
 *
 * Two supporting details:
 *   - Rows are locked in a deterministic order (sorted by id). Two orders containing the
 *     same two products in opposite orders would otherwise each hold the lock the other
 *     needs, and MySQL would kill one with a deadlock error. Consistent lock ordering is
 *     the standard, cheap prevention.
 *   - Everything — the locks, the stock decrements, the order, the line items — is one
 *     transaction, so if line 4 is short, lines 1-3 do not silently stay decremented. The
 *     rollback restores the world exactly, and the customer gets one clean 409 naming the
 *     product that was short. Partial checkouts are the thing that makes inventory drift
 *     away from reality until someone does a manual audit.
 *
 * --- (2) NEVER TRUST A CLIENT-SENT PRICE. ---
 *
 * The checkout payload carries no prices at all (see order.schema.ts). If it did — and
 * plenty of real shops have shipped this — then the request is just JSON, and JSON is
 * written by whoever is holding the keyboard:
 *
 *      POST /api/orders
 *      { "items": [{ "productId": 7, "quantity": 1, "price": 0.01 }], ... }
 *
 * There is no browser to stop them, no form validation to bypass, nothing. Any "but our
 * frontend would never send that" is answered by `curl`. The client is not a trusted part
 * of your system; it is the *least* trusted part, because it runs entirely on the
 * attacker's computer.
 *
 * So the price used for the order is the one read out of `products` inside the locked
 * transaction, at the moment of purchase. The subtotal, shipping, tax and total are all
 * recomputed server-side from those values (utils/money.ts) — the client's arithmetic is
 * never even parsed, which is the strongest form of "not trusted": there is nothing to
 * validate, because we did not accept it. The same rule kills the sibling attacks: a
 * negative quantity to generate a refund (schema: `min(1)`), a discount code the client
 * marks as "applied", or a shipping cost of 0 asserted by the caller.
 *
 * The general principle, worth stating once: the client tells you *intent* (what it wants),
 * the server determines *facts* (what that costs, whether it is allowed, whether it is
 * available). Any fact you accept from the client is a fact an attacker can choose.
 */
export async function checkout(userId: number, input: CheckoutInput): Promise<Order> {
  /**
   * IDEMPOTENCY — the fast path.
   *
   * If this key has already produced an order, return that order and do nothing else. No
   * stock is decremented, no second row is written, and the caller cannot tell the
   * difference between this and the original success. That is the entire contract.
   *
   * This lookup is an OPTIMISATION, not the safety mechanism. Two retries racing each other
   * would both find nothing here and both proceed — a classic time-of-check/time-of-use
   * gap. The thing that actually makes this airtight is the UNIQUE (user_id,
   * idempotency_key) constraint, which lets the DATABASE arbitrate: the loser's INSERT
   * fails with ER_DUP_ENTRY, its whole transaction rolls back (so its stock decrements are
   * undone), and it returns the winner's order. See the catch below.
   *
   * Checking first simply means the common case — a retry seconds or minutes later — costs
   * one indexed SELECT instead of a full transaction that is doomed to roll back.
   */
  if (input.idempotencyKey) {
    const existing = await findOrderIdByIdempotencyKey(userId, input.idempotencyKey);
    if (existing !== null) {
      return getOrderById(existing, userId, 'customer');
    }
  }

  // Merge duplicate lines: a cart that lists product 7 twice must lock and decrement once,
  // or the FOR UPDATE ordering guarantee below is meaningless.
  const requested = new Map<number, number>();
  for (const item of input.items) {
    requested.set(item.productId, (requested.get(item.productId) ?? 0) + item.quantity);
  }

  // Deterministic lock order — see the deadlock note above.
  const productIds = [...requested.keys()].sort((a, b) => a - b);

  let orderId: number;
  try {
    orderId = await runCheckoutTransaction(userId, input, requested, productIds);
  } catch (error) {
    // The concurrent-retry case. Two copies of the same request raced, both got past the
    // fast-path SELECT, both ran the transaction — and the database rejected the second
    // INSERT because the (user_id, idempotency_key) pair was already taken.
    //
    // That rejection is a SUCCESS, not a failure: the order exists, which is precisely what
    // the caller asked for. Its own transaction has already rolled back, so the stock it
    // decremented is restored and nothing is double-counted. All that remains is to hand
    // back the order the winner created.
    //
    // Note this is only safe because the key is scoped to the user. A globally-unique key
    // would let one customer's collision surface another customer's order.
    if (input.idempotencyKey && isDuplicateEntry(error)) {
      const winner = await findOrderIdByIdempotencyKey(userId, input.idempotencyKey);
      if (winner !== null) {
        return getOrderById(winner, userId, 'customer');
      }
    }
    throw error;
  }

  // Read back outside the transaction: the commit has happened, so this is the durable truth.
  const order = await findOrderById(orderId);
  if (!order) {
    throw new AppError(500, 'INTERNAL_ERROR', 'Order was created but could not be loaded.');
  }
  return order;
}

/**
 * The transaction itself, extracted so `checkout` above can wrap it in the idempotency
 * try/catch without burying the happy path in a second level of nesting.
 *
 * Everything in here is all-or-nothing: the row locks, the stock check, the decrements and
 * both INSERTs commit together or roll back together. A partial checkout — stock taken but
 * no order written — is the one outcome that must be impossible.
 */
async function runCheckoutTransaction(
  userId: number,
  input: CheckoutInput,
  requested: Map<number, number>,
  productIds: number[],
): Promise<number> {
  return withTransaction(async (conn) => {
    const placeholders = productIds.map(() => '?').join(', ');

    const products = await query<LockedProductRow>(
      `SELECT id, title, price, stock, image_url, is_active
         FROM products
        WHERE id IN (${placeholders})
        ORDER BY id
        FOR UPDATE`,
      productIds,
      conn,
    );

    const byId = new Map(products.map((product) => [product.id, product]));

    const lines: Array<OrderItem & { productId: number }> = [];

    for (const productId of productIds) {
      const product = byId.get(productId);
      const quantity = requested.get(productId) ?? 0;

      if (!product || product.is_active === 0) {
        // A product that was delisted while it sat in someone's cart. 404, not 409: the
        // problem is the item, not the stock level.
        throw new AppError(404, 'NOT_FOUND', 'One or more products in your cart are unavailable.');
      }

      if (product.stock < quantity) {
        // Name the product. "Something in your cart is out of stock" forces the customer to
        // play twenty questions with their own basket; the frontend can highlight the exact
        // line from this message.
        throw new AppError(
          409,
          'OUT_OF_STOCK',
          `"${product.title}" only has ${product.stock} left in stock.`,
          { [String(productId)]: [`Only ${product.stock} available`] },
        );
      }

      lines.push({
        productId,
        title: product.title,
        // THE price: read from the database, under lock, right now.
        unitPrice: Number(product.price),
        imageUrl: product.image_url,
        quantity,
      });
    }

    // The decrement carries its own `AND stock >= ?` guard. Strictly redundant while we hold
    // the row lock — but it costs nothing, and it means that if someone later refactors the
    // FOR UPDATE away, the UPDATE simply affects 0 rows instead of writing a negative stock.
    // (The `stock` column is UNSIGNED, so a negative would actually error out — a third,
    // schema-level layer of the same guarantee. Defence in depth, cheaply.)
    for (const line of lines) {
      const result = await execute(
        `UPDATE products SET stock = stock - ? WHERE id = ? AND stock >= ?`,
        [line.quantity, line.productId, line.quantity],
        conn,
      );
      if (result.affectedRows !== 1) {
        throw new AppError(409, 'OUT_OF_STOCK', `"${line.title}" is no longer available.`);
      }
    }

    const totals = calculateTotals(lines);

    const orderResult = await execute(
      `INSERT INTO orders
         (order_number, user_id, status, subtotal, shipping, tax, total, shipping_address,
          idempotency_key)
       VALUES (?, ?, 'pending', ?, ?, ?, ?, ?, ?)`,
      [
        generateOrderNumber(),
        userId,
        totals.subtotal,
        totals.shipping,
        totals.tax,
        totals.total,
        // mysql2 serialises the object for the JSON column.
        JSON.stringify(input.shippingAddress),
        // The UNIQUE (user_id, idempotency_key) constraint is the arbiter: if a concurrent
        // retry already committed with this key, THIS insert fails with ER_DUP_ENTRY, the
        // transaction rolls back (undoing the stock decrements above), and the catch around
        // withTransaction returns the order the winner created.
        input.idempotencyKey ?? null,
      ],
      conn,
    );

    const newOrderId = orderResult.insertId;

    // Bulk insert: one statement for every line, not one round trip per line. The nested
    // array is expanded by mysql2's `?` -> VALUES (...), (...) handling, and the values are
    // still escaped — this is not string building.
    await execute(
      `INSERT INTO order_items (order_id, product_id, title, unit_price, image_url, quantity)
       VALUES ?`,
      [
        lines.map((line) => [
          newOrderId,
          line.productId,
          // Snapshotted. If the product is renamed or repriced tomorrow, this receipt does
          // not change — see the schema comment on order_items.
          line.title,
          line.unitPrice,
          line.imageUrl,
          line.quantity,
        ]),
      ],
      conn,
    );

    return newOrderId;
  });
}

/** Has this (user, key) pair already produced an order? */
async function findOrderIdByIdempotencyKey(
  userId: number,
  key: string,
): Promise<number | null> {
  const rows = await query<RowDataPacket & { id: number }>(
    `SELECT id FROM orders WHERE user_id = ? AND idempotency_key = ? LIMIT 1`,
    [userId, key],
  );
  return rows[0]?.id ?? null;
}

/**
 * MySQL's duplicate-key error. Narrowed rather than trusted: Node's own filesystem errors
 * also carry a string `code`, so a bare `error.code === 'ER_DUP_ENTRY'` check against an
 * `unknown` would happily match things that are not MySQL errors at all.
 */
function isDuplicateEntry(error: unknown): boolean {
  return (
    typeof error === 'object' &&
    error !== null &&
    'code' in error &&
    (error as { code: unknown }).code === 'ER_DUP_ENTRY'
  );
}

/* ------------------------------------------------------------------ */
/* Reads                                                               */
/* ------------------------------------------------------------------ */

export async function listOrdersForUser(
  userId: number,
  input: OrderQueryInput,
): Promise<Paginated<Order>> {
  const rows = await query<OrderRow>(
    `SELECT o.id, o.order_number, o.user_id, o.status, o.subtotal, o.shipping, o.tax, o.total,
            o.shipping_address, o.created_at, COUNT(*) OVER() AS total_count
       FROM orders o
      WHERE o.user_id = ?
      ORDER BY o.created_at DESC, o.id DESC
      LIMIT ? OFFSET ?`,
    [userId, input.pageSize, offsetOf(input.page, input.pageSize)],
  );

  const total = rows[0]?.total_count ?? 0;
  // One batched query for every line item on the page — the same N+1 avoidance as the
  // product galleries.
  const items = await loadOrderItems(rows.map((row) => row.id));

  return {
    items: rows.map((row) => toOrder(row, items.get(row.id) ?? [])),
    meta: buildMeta(input.page, input.pageSize, total),
  };
}

/**
 * IDOR / BROKEN OBJECT LEVEL AUTHORIZATION — OWASP API #1, and the reason for the
 * `requesterId` parameter.
 *
 * The naive handler is `SELECT * FROM orders WHERE id = ?`, and it is a data breach:
 *
 *     GET /api/orders/1043      <- my order. Fine.
 *     GET /api/orders/1042      <- someone else's order. Also fine, apparently.
 *
 * The caller *is* authenticated — that is the trap. They have a perfectly valid token; they
 * are exactly who they say they are. The bug is that we checked **authentication** (who are
 * you?) and forgot **authorization** (are you allowed to see *this specific object*?).
 * Every id in the URL is a number an attacker can change, and a `for i in {1..100000}` loop
 * over an endpoint like this has dumped customer names, addresses, phone numbers and
 * purchase histories out of more real APIs than any other single bug class. It requires no
 * skill whatsoever, which is exactly why it keeps happening.
 *
 * The fix is structural, not a code review habit: the ownership check is part of the *query*
 * — `AND user_id = ?` — so there is no path through this function that can return another
 * user's row. It is impossible to forget the check later, because there is no version of the
 * query without it. (An `if (order.userId !== requesterId) throw` after the fact would work
 * too, but it can be deleted by accident; a WHERE clause cannot be deleted by accident
 * without the query obviously changing meaning.)
 *
 * Admins bypass it — deliberately, explicitly, and only because the role came out of a
 * signature-verified token that the caller cannot forge.
 *
 * Note also that we 404 rather than 403 when the order belongs to someone else: telling an
 * attacker "this order exists, but it is not yours" confirms which ids are real, which is
 * exactly the information they were probing for.
 */
export async function getOrderById(
  orderId: number,
  requesterId: number,
  requesterRole: UserRole,
): Promise<Order> {
  const order = await findOrderById(orderId, requesterRole === 'admin' ? undefined : requesterId);

  if (!order) {
    throw new AppError(404, 'NOT_FOUND', 'Order not found.');
  }
  return order;
}

/** `ownerId === undefined` means "no ownership filter" — reachable only for admins, above. */
async function findOrderById(orderId: number, ownerId?: number): Promise<Order | null> {
  const rows = await query<OrderRow>(
    `SELECT o.id, o.order_number, o.user_id, o.status, o.subtotal, o.shipping, o.tax, o.total,
            o.shipping_address, o.created_at, 0 AS total_count
       FROM orders o
      WHERE o.id = ? ${ownerId === undefined ? '' : 'AND o.user_id = ?'}
      LIMIT 1`,
    ownerId === undefined ? [orderId] : [orderId, ownerId],
  );

  const row = rows[0];
  if (!row) return null;

  const items = await loadOrderItems([row.id]);
  return toOrder(row, items.get(row.id) ?? []);
}

export async function updateOrderStatus(
  orderId: number,
  input: UpdateStatusInput,
): Promise<Order> {
  const result = await execute(`UPDATE orders SET status = ? WHERE id = ?`, [
    input.status,
    orderId,
  ]);

  if (result.affectedRows === 0) {
    throw new AppError(404, 'NOT_FOUND', 'Order not found.');
  }

  // Admin-only route, so no ownership filter. A production system would also restock the
  // items on a transition to `cancelled` — omitted here because a real one needs a refund
  // flow and an idempotency guard (cancelling twice must not restock twice), which is a
  // bigger story than this endpoint is trying to tell.
  const order = await findOrderById(orderId);
  if (!order) {
    throw new AppError(404, 'NOT_FOUND', 'Order not found.');
  }
  return order;
}

async function loadOrderItems(orderIds: number[]): Promise<Map<number, OrderItem[]>> {
  const byOrder = new Map<number, OrderItem[]>();
  if (orderIds.length === 0) return byOrder;

  const placeholders = orderIds.map(() => '?').join(', ');
  const rows = await query<OrderItemRow>(
    `SELECT order_id, product_id, title, unit_price, image_url, quantity
       FROM order_items
      WHERE order_id IN (${placeholders})
      ORDER BY order_id, id`,
    orderIds,
  );

  for (const row of rows) {
    const item: OrderItem = {
      productId: row.product_id,
      title: row.title,
      unitPrice: Number(row.unit_price),
      quantity: row.quantity,
      imageUrl: row.image_url,
    };
    const existing = byOrder.get(row.order_id);
    if (existing) existing.push(item);
    else byOrder.set(row.order_id, [item]);
  }

  return byOrder;
}

function toOrder(row: OrderRow, items: OrderItem[]): Order {
  return {
    id: row.id,
    orderNumber: row.order_number,
    userId: row.user_id,
    status: row.status,
    items,
    subtotal: Number(row.subtotal),
    shipping: Number(row.shipping),
    tax: Number(row.tax),
    total: Number(row.total),
    // mysql2 parses JSON columns for us, but a row written by an older schema (or by hand)
    // could still be a string — narrow rather than cast.
    shippingAddress:
      typeof row.shipping_address === 'string'
        ? (JSON.parse(row.shipping_address) as Address)
        : row.shipping_address,
    createdAt: row.created_at.toISOString(),
  };
}
