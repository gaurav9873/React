import 'dotenv/config';
import { z } from 'zod';
import { parseDuration } from '../utils/duration.ts';

/**
 * Config is validated **once, at boot, before anything else runs**.
 *
 * The alternative — reading `process.env.FOO` at the call site — fails at 3am on the
 * first request that happens to touch that code path, with a `undefined is not a
 * string` deep inside a library. Fail-fast turns a latent production incident into a
 * loud crash during deploy, when a rollback is still cheap. This is the same reason a
 * container orchestrator would rather see the process exit than serve broken traffic.
 */
const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().positive().default(4000),
  CLIENT_ORIGIN: z.string().url(),

  DB_HOST: z.string().min(1),
  DB_PORT: z.coerce.number().int().positive().default(3306),
  DB_USER: z.string().min(1),
  // An empty password is legitimate on a stock local MySQL, so no `.min(1)` here.
  DB_PASSWORD: z.string().default(''),
  DB_NAME: z.string().min(1),

  // Two *different* secrets. If they were the same, a stolen 15-minute access token
  // could be replayed as a refresh token and upgraded into long-lived access.
  JWT_ACCESS_SECRET: z.string().min(16, 'must be at least 16 characters'),
  JWT_REFRESH_SECRET: z.string().min(16, 'must be at least 16 characters'),
  ACCESS_TOKEN_TTL: z.string().default('15m'),
  REFRESH_TOKEN_TTL: z.string().default('7d'),

  MAX_UPLOAD_BYTES: z.coerce.number().int().positive().default(2_097_152),
});

const parsed = envSchema.safeParse(process.env);

if (!parsed.success) {
  const lines = parsed.error.issues.map((issue) => {
    const key = issue.path.join('.') || '(root)';
    return `  - ${key}: ${issue.message}`;
  });
  // Printed, not thrown: a stack trace here is noise. The operator needs the list of
  // bad/missing keys and a pointer at .env.example, nothing more.
  console.error(
    ['', 'Invalid environment configuration:', ...lines, '', 'See server/.env.example.', ''].join(
      '\n',
    ),
  );
  process.exit(1);
}

const raw = parsed.data;

/**
 * Frozen so a stray `env.NODE_ENV = 'development'` in a test helper (or a compromised
 * dependency) cannot silently flip production into leaking stack traces.
 */
export const env = Object.freeze({
  ...raw,
  isProduction: raw.NODE_ENV === 'production',
  isDevelopment: raw.NODE_ENV === 'development',

  // Durations are parsed once here so the rest of the app deals in numbers, not in
  // "is this string milliseconds or seconds?" ambiguity — a classic source of tokens
  // that expire 1000x too early or too late.
  accessTokenTtlSeconds: Math.floor(parseDuration(raw.ACCESS_TOKEN_TTL) / 1000),
  refreshTokenTtlMs: parseDuration(raw.REFRESH_TOKEN_TTL),
});

export type Env = typeof env;
