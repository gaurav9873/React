import { z } from 'zod';

/**
 * Password policy: length over composition.
 *
 * NIST 800-63B explicitly recommends *dropping* the "1 uppercase, 1 digit, 1 symbol" rules
 * — they push users into `Password1!`, which is in every cracking dictionary, while
 * banning `correct horse battery staple`, which is far stronger. Length is the variable
 * that actually buys entropy. The 72-byte ceiling is not arbitrary either: bcrypt silently
 * *truncates* input beyond 72 bytes, so a longer password gives a false sense of security
 * and would make two different long passwords hash identically. We reject rather than
 * silently truncate.
 */
const password = z
  .string()
  .min(8, 'Password must be at least 8 characters')
  .max(72, 'Password must be at most 72 characters');

export const registerSchema = z.object({
  name: z.string().trim().min(2, 'Name must be at least 2 characters').max(120),
  // Lowercased on the way in: emails are case-insensitive in practice, and the UNIQUE index
  // is not — without this, Ada@x.com and ada@x.com are two accounts.
  email: z.string().trim().toLowerCase().email('Enter a valid email address').max(255),
  password,
});

export const loginSchema = z.object({
  email: z.string().trim().toLowerCase().email('Enter a valid email address').max(255),
  // No `.min(8)` here on purpose: the login schema must not tell an attacker anything about
  // the password policy, and a legacy user whose password predates the policy must still be
  // able to log in and change it.
  password: z.string().min(1, 'Password is required'),
});

/**
 * The profile update. Note what is NOT here: `role`, `email` and `password`.
 *
 * That is a MASS ASSIGNMENT defence, and it is the whole reason this endpoint takes an
 * explicit allowlist schema rather than spreading `req.body` into an UPDATE. If the schema
 * accepted arbitrary keys, any authenticated customer could `PATCH /auth/me` with
 * `{ "role": "admin" }` and promote themselves — a privilege escalation that has shipped in
 * real products more than once. Zod strips unknown keys by default, so the column list the
 * service writes is bounded by this object and nothing else.
 *
 * Changing an email or a password are separate, deliberately higher-friction flows: both
 * should re-verify the current password, and an email change should re-confirm ownership of
 * the new address. Folding them in here would make them a one-line, un-verified write.
 */
export const updateProfileSchema = z.object({
  name: z.string().trim().min(2, 'Name must be at least 2 characters').max(120).optional(),
  // A relative path from our own /uploads route, or null to remove the avatar. Rejecting an
  // arbitrary absolute URL matters: an attacker who could set `avatarUrl` to any origin
  // would turn every page that renders it into a beacon that leaks each viewer's IP and
  // user-agent to a server they control.
  avatarUrl: z
    .string()
    .regex(/^\/uploads\/[\w.-]+$/, 'Avatar must be an uploaded file path')
    .nullable()
    .optional(),
});

export type RegisterInput = z.infer<typeof registerSchema>;
export type LoginInput = z.infer<typeof loginSchema>;
export type UpdateProfileInput = z.infer<typeof updateProfileSchema>;
