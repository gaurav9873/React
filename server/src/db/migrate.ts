import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import mysql from 'mysql2/promise';
import { env } from '../config/env.ts';

/**
 * Creates the database if it does not exist, then applies schema.sql.
 *
 * This is deliberately *not* a migration framework. A real project needs versioned,
 * forward-only migrations with a `schema_migrations` ledger, because you cannot
 * `CREATE TABLE IF NOT EXISTS` your way to "add a column to a table that has data".
 * For a learning repo whose reset story is "drop it and reseed", one idempotent DDL file
 * is honest and reviewable. The moment this schema has production data, swap it out.
 */

const SCHEMA_PATH = fileURLToPath(new URL('./schema.sql', import.meta.url));

/**
 * The connection that creates the database obviously cannot select it first — hence a
 * one-off connection with no `database` set, separate from the app pool.
 */
async function ensureDatabaseExists(): Promise<void> {
  const conn = await mysql.createConnection({
    host: env.DB_HOST,
    port: env.DB_PORT,
    user: env.DB_USER,
    password: env.DB_PASSWORD,
  });
  try {
    // The database *name* is an identifier, and identifiers cannot be bound as `?`
    // placeholders (a placeholder is always a value). `mysql.escapeId` is the correct
    // escape hatch — never template a raw string in here.
    await conn.query(
      `CREATE DATABASE IF NOT EXISTS ${mysql.escapeId(env.DB_NAME)}
         CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci`,
    );
    console.log(`✓ database ${env.DB_NAME} ready`);
  } finally {
    await conn.end();
  }
}

/**
 * Splits schema.sql into individual statements.
 *
 * `multipleStatements: true` on the connection would let us fire the whole file at once,
 * but it is a footgun: it turns any future SQL-injection bug anywhere in the app into a
 * "; DROP TABLE users; --" chain instead of a single mangled query. We keep the driver
 * locked down and do the splitting ourselves.
 *
 * Line comments are stripped first, so a `;` inside a `--` comment cannot split a
 * statement in half.
 */
function splitStatements(sql: string): string[] {
  return sql
    .split('\n')
    .map((line) => line.replace(/--.*$/, ''))
    .join('\n')
    .split(';')
    .map((statement) => statement.trim())
    .filter((statement) => statement.length > 0);
}

async function migrate(): Promise<void> {
  await ensureDatabaseExists();

  const sql = await readFile(SCHEMA_PATH, 'utf8');
  const statements = splitStatements(sql);

  const conn = await mysql.createConnection({
    host: env.DB_HOST,
    port: env.DB_PORT,
    user: env.DB_USER,
    password: env.DB_PASSWORD,
    database: env.DB_NAME,
  });

  try {
    for (const statement of statements) {
      await conn.query(statement);
    }
    console.log(`✓ applied ${statements.length} statements from schema.sql`);
  } finally {
    await conn.end();
  }
}

migrate()
  .then(() => process.exit(0))
  .catch((error: unknown) => {
    console.error('✗ migration failed:', error);
    // Non-zero exit so `npm run db:reset` stops here instead of seeding a broken schema.
    process.exit(1);
  });
