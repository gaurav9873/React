import mysql from 'mysql2/promise';
import type { Pool, PoolConnection, ResultSetHeader, RowDataPacket } from 'mysql2/promise';
import { env } from './env.ts';

/**
 * A **pool**, not a single connection.
 *
 * A MySQL connection is a stateful TCP socket that can run exactly one query at a time.
 * With one shared connection, every concurrent HTTP request queues behind the slowest
 * query in the app — your p99 becomes the sum of everything in flight. Opening a fresh
 * connection per request is the other extreme: the TCP + auth handshake costs several
 * milliseconds and MySQL's `max_connections` is a hard ceiling you will hit under load.
 *
 * The pool is the middle ground: a bounded set of warm connections, checked out for the
 * duration of a query and returned. `connectionLimit` is a backpressure valve — once
 * they are all busy, requests wait in Node instead of stampeding the database.
 */
export const pool: Pool = mysql.createPool({
  host: env.DB_HOST,
  port: env.DB_PORT,
  user: env.DB_USER,
  password: env.DB_PASSWORD,
  database: env.DB_NAME,
  waitForConnections: true,
  connectionLimit: 10,
  // 0 = unbounded queue. We would rather requests wait (and time out at the HTTP layer)
  // than have the driver throw a confusing "queue limit reached" error.
  queueLimit: 0,
  // DECIMAL columns arrive as *strings* by default, because a DECIMAL can exceed what an
  // IEEE-754 double represents exactly. Our money values are far below 2^53, so decoding
  // them as numbers is safe and spares every mapper a `Number(row.price)`. The invariant
  // that keeps it safe: money is *stored and summed* as DECIMAL in MySQL, and any JS-side
  // arithmetic goes through the integer-cents helpers in utils/money.ts.
  decimalNumbers: true,
  // Store and read everything in UTC. Server-local timezones are how you end up with
  // orders that were placed "an hour in the future" after a DST change.
  timezone: 'Z',
});

/** Anything you can run a query on: the pool itself, or a transaction's connection. */
export type Queryable = Pool | PoolConnection;

/**
 * The values a `?` placeholder may legitimately bind to. Typed rather than `unknown[]` so
 * that passing, say, a whole request object as a parameter is a compile error instead of a
 * runtime `[object Object]` in a WHERE clause. The recursive array case is what makes the
 * bulk `INSERT ... VALUES ?` form (one statement, many rows) type-check.
 */
export type SqlParam = string | number | boolean | Date | Buffer | null | undefined | SqlParam[];
export type SqlParams = SqlParam[];

/**
 * SELECT helper. `params` are bound as placeholders — see the SQL-injection note in
 * `products/product.service.ts`, where the first real query lives.
 */
export async function query<T extends RowDataPacket>(
  sql: string,
  params: SqlParams = [],
  conn: Queryable = pool,
): Promise<T[]> {
  const [rows] = await conn.query<T[]>(sql, params);
  return rows;
}

/** INSERT/UPDATE/DELETE helper — gives back `insertId` / `affectedRows`. */
export async function execute(
  sql: string,
  params: SqlParams = [],
  conn: Queryable = pool,
): Promise<ResultSetHeader> {
  const [result] = await conn.query<ResultSetHeader>(sql, params);
  return result;
}

/**
 * Runs `fn` inside a transaction on a single dedicated connection.
 *
 * Why a dedicated connection: `BEGIN` is *connection state*. If the callback grabbed a
 * different connection from the pool for one of its queries, that query would run
 * outside the transaction and would not roll back — a silent, data-corrupting bug. So
 * the connection is threaded explicitly into every query the callback makes.
 *
 * Why the release is in `finally`: a connection that is never released is gone from the
 * pool forever. Leak `connectionLimit` of them (which a burst of errors will do in
 * seconds) and the app hangs with every request parked in the acquire queue — an outage
 * that looks like "the database is slow" and is actually "we lost our connections".
 * `finally` runs on success, on throw, and on early return. It is the only correct place.
 */
export async function withTransaction<T>(fn: (conn: PoolConnection) => Promise<T>): Promise<T> {
  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();
    const result = await fn(conn);
    await conn.commit();
    return result;
  } catch (error) {
    // Best-effort: if the connection itself died, the server already rolled back for us,
    // and we must not let a rollback failure mask the original error the caller needs.
    await conn.rollback().catch(() => undefined);
    throw error;
  } finally {
    conn.release();
  }
}

/** Boot-time reachability probe — see index.ts for why we check before we listen. */
export async function assertDatabaseConnection(): Promise<void> {
  const conn = await pool.getConnection();
  try {
    await conn.ping();
  } finally {
    conn.release();
  }
}
