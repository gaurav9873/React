import bcrypt from 'bcryptjs';
import type { RowDataPacket } from 'mysql2/promise';
import { execute, query, withTransaction } from '../../config/db.ts';
import type { Queryable } from '../../config/db.ts';
import { env } from '../../config/env.ts';
import { AppError } from '../../middleware/errorHandler.ts';
import type { AuthResponse, User } from '../../types/api.ts';
import type { LoginInput, RegisterInput, UpdateProfileInput } from './auth.schema.ts';
import {
  generateRefreshToken,
  hashRefreshToken,
  newTokenFamily,
  signAccessToken,
} from './auth.tokens.ts';
import { toUser, type UserRow } from './user.mapper.ts';

/**
 * bcrypt cost factor (a.k.a. work factor / rounds). The hash does 2^12 = 4096 iterations of
 * its internal key schedule, which lands around 200-300ms on current server hardware.
 *
 * WHY HASH AND NOT ENCRYPT:
 *   Encryption is reversible by design — it has a key, and if you can decrypt, so can
 *   anyone who steals the key, which lives on the same machine as the data it protects.
 *   We never need the plaintext password back; we only need to answer "is this the same
 *   string?". A one-way function answers exactly that and nothing more, so a full database
 *   dump yields no passwords. (This also means we *cannot* email a user their password —
 *   which is precisely why any site that can is a site you should not use.)
 *
 * WHY NOT A FAST HASH (SHA-256, MD5):
 *   Speed is the vulnerability. A modern GPU computes billions of SHA-256 hashes a second,
 *   so a leaked table of SHA-256 passwords is cracked — for every user with a
 *   human-plausible password — in hours. bcrypt is *deliberately* slow and memory-touching,
 *   and it salts every hash automatically (the salt is stored inside the 60-char output),
 *   so two users with the same password get different hashes and one rainbow table cannot
 *   attack the whole dump at once.
 *
 * WHY THE COST FACTOR IS A DIAL, NOT A CONSTANT:
 *   It is the one parameter that lets a hash from 2015 stay expensive in 2026. Each +1
 *   doubles the work for the attacker — and for you. Cost 12 is the current sensible
 *   default: ~250ms is invisible to a user logging in once, but it means an attacker with
 *   a stolen dump gets ~4 guesses per second per core instead of ~4 billion, which turns a
 *   weekend of cracking into millennia. Set it too high and /login becomes your own DoS
 *   vector (hence the rate limiter); too low and the dump is cheap to crack. Revisit it as
 *   hardware improves — that is the whole point of it being tunable.
 */
const BCRYPT_COST = 12;

/**
 * A real bcrypt hash of a random string, computed once at boot. Used *only* to burn the
 * same CPU time on an unknown-email login as a real password check would — see `login()`.
 */
const DUMMY_HASH = bcrypt.hashSync('timing-equalisation-placeholder', BCRYPT_COST);

interface RefreshTokenRow extends RowDataPacket {
  id: number;
  user_id: number;
  family_id: string;
  expires_at: Date;
  revoked_at: Date | null;
}

interface IssuedSession {
  auth: AuthResponse;
  refreshToken: string;
}

/** Issues a fresh access token + a brand-new refresh-token family (i.e. a new login). */
async function issueSession(user: User): Promise<IssuedSession> {
  const refreshToken = generateRefreshToken();

  await execute(
    `INSERT INTO refresh_tokens (user_id, token_hash, family_id, expires_at)
     VALUES (?, ?, ?, ?)`,
    [
      user.id,
      hashRefreshToken(refreshToken),
      newTokenFamily(),
      new Date(Date.now() + env.refreshTokenTtlMs),
    ],
  );

  return {
    auth: {
      user,
      accessToken: signAccessToken(user.id, user.role),
      // The client uses this to schedule a pre-emptive refresh instead of waiting for a
      // 401. Seconds, not milliseconds — matching the JWT `exp` claim's unit.
      expiresIn: env.accessTokenTtlSeconds,
    },
    refreshToken,
  };
}

export async function register(input: RegisterInput): Promise<IssuedSession> {
  const passwordHash = await bcrypt.hash(input.password, BCRYPT_COST);

  // We do NOT pre-check "does this email exist" and then insert. That is a TOCTOU race:
  // two simultaneous registrations both see the address as free. Instead we let the UNIQUE
  // index arbitrate and translate its ER_DUP_ENTRY into a 409 — the database is the only
  // component that can make this decision atomically.
  //
  // (Honest trade-off: this endpoint therefore *does* reveal whether an email is
  // registered. That is a real enumeration leak. The airtight fix is to always return 202
  // and send a "you already have an account" email instead — a UX cost most consumer sites
  // decline to pay. Login, below, leaks nothing, which is where it matters most.)
  let userId: number;
  try {
    const result = await execute(
      `INSERT INTO users (name, email, password_hash, role) VALUES (?, ?, ?, 'customer')`,
      [input.name, input.email, passwordHash],
    );
    userId = result.insertId;
  } catch (error) {
    if (isDuplicateEntry(error)) {
      throw new AppError(409, 'CONFLICT', 'An account with that email already exists.');
    }
    throw error;
  }

  const user = await findUserById(userId);
  if (!user) {
    throw new AppError(500, 'INTERNAL_ERROR', 'Failed to create the account.');
  }
  return issueSession(user);
}

export async function login(input: LoginInput): Promise<IssuedSession> {
  const rows = await query<UserRow>(
    `SELECT id, name, email, password_hash, role, avatar_url, created_at
       FROM users
      WHERE email = ?
      LIMIT 1`,
    [input.email],
  );

  const row = rows[0];

  /**
   * USER ENUMERATION, AND THE TWO CHANNELS THAT LEAK IT.
   *
   * Channel 1 — the response. If an unknown email returned "no account with that email"
   * and a wrong password returned "incorrect password", then /login is a free membership
   * oracle: an attacker feeds it a breach dump and learns exactly which of those 10 million
   * addresses have accounts here. That list is worth money on its own (targeted phishing:
   * "we noticed unusual activity on your ShopSphere account") and it halves the work of
   * credential stuffing. So both cases return the *identical* message and status.
   *
   * Channel 2 — the clock. Subtler, and the reason for the dummy hash. If we returned early
   * on an unknown email, that path would skip bcrypt entirely and answer in ~2ms, while a
   * known email with a wrong password would take ~250ms. The response text says nothing,
   * but the *timing* says everything, and it is trivially measurable over a network. So the
   * unknown-email path deliberately performs a bcrypt comparison against a throwaway hash:
   * same work, same latency, no signal. (The result of that comparison is discarded — it is
   * pure timing ballast.)
   */
  const passwordMatches = await bcrypt.compare(input.password, row?.password_hash ?? DUMMY_HASH);

  if (!row || !passwordMatches) {
    throw new AppError(401, 'UNAUTHENTICATED', 'Incorrect email or password.');
  }

  return issueSession(toUser(row));
}

/**
 * REFRESH TOKEN ROTATION + REUSE DETECTION.
 *
 * The problem rotation solves: a refresh token lives for a week, so if one leaks (a stolen
 * backup, a shared machine, a malicious extension) the attacker has a week of quiet access
 * and *nothing observable happens*. There is no signal to act on.
 *
 * Rotation: every /refresh consumes the presented token and hands back a new one. So a
 * given refresh token is valid exactly once. That alone does not stop a thief — it just
 * means one of the two parties (victim or attacker) ends up holding a token the other has
 * already spent.
 *
 * Reuse detection is what turns that into a defence. When a token that has *already been
 * rotated away* is presented, there is only one explanation: two parties hold copies of the
 * same token, i.e. it was stolen. Which of the two is the thief is unknowable — the honest
 * client and the attacker are indistinguishable at this endpoint — so we do the only safe
 * thing and **revoke the entire family**: every refresh token descended from that original
 * login dies. Both parties are logged out; the legitimate user re-authenticates with a
 * password (which the attacker does not have) and the stolen token is now worthless.
 *
 * The theft has been converted from "a week of silent access" into "one forced re-login,
 * and a security event you can alert on". This is exactly the OAuth 2.1 / BCP guidance for
 * public clients, and it is the single best answer to "how do you handle a stolen refresh
 * token?" — because the honest answer is "you cannot prevent the theft; you can make it
 * short-lived and loud".
 *
 * (Known sharp edge: a network retry or a double-mounted React effect can legitimately
 * replay one refresh and trip the alarm. Production systems soften this with a few-second
 * grace window on the just-rotated token. We keep the strict version here because it is the
 * one worth understanding.)
 */
export async function refresh(rawToken: string | undefined): Promise<IssuedSession> {
  if (!rawToken) {
    throw new AppError(401, 'UNAUTHENTICATED', 'No refresh token provided.');
  }

  const tokenHash = hashRefreshToken(rawToken);

  return withTransaction(async (conn) => {
    // FOR UPDATE: two tabs refreshing at the same instant would otherwise both read the
    // token as valid and both rotate it, and one of them would immediately look like reuse.
    // The row lock serialises them.
    const rows = await query<RefreshTokenRow>(
      `SELECT id, user_id, family_id, expires_at, revoked_at
         FROM refresh_tokens
        WHERE token_hash = ?
        LIMIT 1
        FOR UPDATE`,
      [tokenHash],
      conn,
    );

    const stored = rows[0];

    // Unknown hash: forged, or belongs to a family we already burned down.
    if (!stored) {
      throw new AppError(401, 'UNAUTHENTICATED', 'Invalid refresh token.');
    }

    if (stored.revoked_at !== null) {
      // *** REUSE DETECTED *** — see the doc comment above. Burn the family.
      await execute(
        `UPDATE refresh_tokens
            SET revoked_at = CURRENT_TIMESTAMP
          WHERE family_id = ? AND revoked_at IS NULL`,
        [stored.family_id],
      conn,
      );
      // In a real deployment this is a paging-worthy event, not a console line: it is the
      // strongest evidence you will ever get that a specific user's session was stolen.
      console.warn(
        `[security] refresh token reuse detected for user ${stored.user_id}; family ${stored.family_id} revoked`,
      );
      throw new AppError(401, 'UNAUTHENTICATED', 'Invalid refresh token.');
    }

    if (stored.expires_at.getTime() <= Date.now()) {
      throw new AppError(401, 'UNAUTHENTICATED', 'Your session has expired. Please sign in again.');
    }

    const user = await findUserById(stored.user_id, conn);
    if (!user) {
      // The account was deleted while the token was still live.
      throw new AppError(401, 'UNAUTHENTICATED', 'Invalid refresh token.');
    }

    // Rotate: the presented token is consumed, and its successor joins the SAME family, so
    // the chain of custody from the original login stays traceable.
    const nextToken = generateRefreshToken();

    await execute(
      `UPDATE refresh_tokens SET revoked_at = CURRENT_TIMESTAMP WHERE id = ?`,
      [stored.id],
      conn,
    );

    await execute(
      `INSERT INTO refresh_tokens (user_id, token_hash, family_id, expires_at)
       VALUES (?, ?, ?, ?)`,
      [
        user.id,
        hashRefreshToken(nextToken),
        stored.family_id,
        new Date(Date.now() + env.refreshTokenTtlMs),
      ],
      conn,
    );

    return {
      auth: {
        user,
        accessToken: signAccessToken(user.id, user.role),
        expiresIn: env.accessTokenTtlSeconds,
      },
      refreshToken: nextToken,
    };
  });
}

/**
 * Logout revokes the token server-side as well as clearing the cookie.
 *
 * Clearing the cookie alone would be theatre: it removes the *browser's* copy, but anyone
 * who had already captured the token could keep using it for the rest of the week. "Log
 * out" must mean the credential is dead, not merely forgotten by one client.
 */
export async function logout(rawToken: string | undefined): Promise<void> {
  if (!rawToken) return;

  await execute(
    `UPDATE refresh_tokens
        SET revoked_at = CURRENT_TIMESTAMP
      WHERE token_hash = ? AND revoked_at IS NULL`,
    [hashRefreshToken(rawToken)],
  );
  // Deliberately no error if nothing matched: logout is idempotent, and telling a caller
  // "that token did not exist" is a free oracle for no benefit.
}

export async function findUserById(id: number, conn?: Queryable): Promise<User | null> {
  const rows = await query<UserRow>(
    `SELECT id, name, email, password_hash, role, avatar_url, created_at
       FROM users
      WHERE id = ?
      LIMIT 1`,
    [id],
    conn,
  );
  const row = rows[0];
  return row ? toUser(row) : null;
}

/**
 * Update the caller's own profile.
 *
 * The `id` comes from the VERIFIED JWT (`req.user`), never from the request body or a URL
 * param. That is the entire defence against IDOR / broken object level authorization —
 * OWASP's #1 API risk. If this took a `userId` from the client, any authenticated user
 * could edit anybody's profile by changing one number, and the endpoint would still look
 * perfectly reasonable in review.
 *
 * The column list is built from an ALLOWLIST of keys the schema permitted — a dynamic
 * `SET ${Object.keys(body)}` would hand the client control of which columns get written,
 * which is mass assignment with extra steps.
 */
export async function updateProfile(
  id: number,
  input: UpdateProfileInput,
): Promise<User> {
  const assignments: string[] = [];
  const params: Array<string | null> = [];

  if (input.name !== undefined) {
    assignments.push('name = ?');
    params.push(input.name);
  }
  if (input.avatarUrl !== undefined) {
    assignments.push('avatar_url = ?');
    params.push(input.avatarUrl);
  }

  // A PATCH with nothing to change is not an error — it is a no-op. Returning the current
  // record keeps the endpoint idempotent and saves the client a special case.
  if (assignments.length > 0) {
    await execute(`UPDATE users SET ${assignments.join(', ')} WHERE id = ?`, [
      ...params,
      id,
    ]);
  }

  const user = await findUserById(id);
  if (!user) {
    throw new AppError(401, 'UNAUTHENTICATED', 'Your account no longer exists.');
  }
  return user;
}

function isDuplicateEntry(error: unknown): boolean {
  return (
    typeof error === 'object' &&
    error !== null &&
    'code' in error &&
    (error as { code: unknown }).code === 'ER_DUP_ENTRY'
  );
}
