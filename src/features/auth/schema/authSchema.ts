import { z } from 'zod';

/**
 * Auth schemas.
 *
 * A password policy note first, because it comes up: the rule below (8+ chars, at least
 * one letter and one number) is deliberately modest. NIST 800-63B's current guidance is
 * that LENGTH is what buys entropy, and that aggressive composition rules ("one uppercase,
 * one symbol, no repeated characters") measurably push users toward `Password1!` and
 * sticky notes. The genuinely useful checks — is this password in a breach corpus? — can
 * only happen on the server. So: a low, honest bar here, and a real check server-side.
 */

const email = z
  .email('Enter a valid email address, e.g. you@example.com.')
  .trim()
  // Emails are case-insensitive in practice, and a user who registered as `Alice@x.com`
  // will absolutely try to sign in as `alice@x.com`. Normalising in the schema means every
  // consumer of these types gets the normalised value and nobody has to remember to do it.
  .toLowerCase();

export const loginSchema = z.object({
  email,
  password: z.string().min(1, 'Enter your password.'),
  // Note: NO strength rules on the LOGIN password. Validating the format of a password the
  // user already has is pointless (it was validated at registration) and actively harmful:
  // if your policy tightened since they signed up, your own users can no longer log in.
});

export type LoginFormValues = z.infer<typeof loginSchema>;

const HAS_LETTER = /[a-zA-Z]/;
const HAS_NUMBER = /\d/;

export const registerSchema = z
  .object({
    name: z
      .string()
      .trim()
      .min(2, 'Your name needs at least 2 characters.')
      .max(60, 'Keep your name under 60 characters.'),
    email,
    password: z
      .string()
      .min(8, 'Use at least 8 characters.')
      .max(72, 'Passwords are capped at 72 characters.')
      // 72 is not arbitrary: bcrypt silently TRUNCATES input at 72 bytes. Allow a longer
      // password and two different passwords sharing a 72-byte prefix become the same
      // hash — a genuine, shipped-in-production vulnerability class.
      .regex(HAS_LETTER, 'Include at least one letter.')
      .regex(HAS_NUMBER, 'Include at least one number.'),
    confirmPassword: z.string().min(1, 'Re-enter your password to confirm it.'),
  })
  /**
   * WHY `.refine` — and why cross-field validation cannot live on the field.
   *
   * Zod validates each key of an object in isolation: the validator attached to
   * `confirmPassword` is handed ONLY the value of `confirmPassword`. It has no access to
   * `password`, because at that point in the parse the object is being built up field by
   * field and there is no "whole object" to look at yet. Any rule that relates two fields
   * therefore has to run AFTER the object shape has been validated — which is exactly what
   * `.refine` (one predicate) and `.superRefine` (many, with fine-grained control over
   * which path each issue attaches to) do: they are object-level checks that receive the
   * fully parsed object.
   *
   * The `path` is the other half of the trick. Without it the issue is reported at the
   * object's root, react-hook-form maps it to `errors['']`, and the message renders
   * nowhere — the form just silently refuses to submit. Naming the path pins the error to
   * the confirm field, where the user's eyes and their focus already are.
   *
   * Also worth knowing: refinements only run if the base object parsed successfully, so
   * you never get "passwords do not match" stacked on top of "password is too short".
   */
  .refine((values) => values.password === values.confirmPassword, {
    message: 'Those passwords don’t match.',
    path: ['confirmPassword'],
  })
  /**
   * A second, independent refinement — `superRefine` would let us emit several issues in
   * one pass, but chaining `.refine` keeps each rule readable and each failure isolated.
   */
  .refine(
    (values) => !values.password.toLowerCase().includes(values.name.toLowerCase().split(' ')[0] ?? '\0'),
    {
      message: 'Don’t put your name in your password — it’s the first thing an attacker tries.',
      path: ['password'],
    },
  );

export type RegisterFormValues = z.infer<typeof registerSchema>;

/* ------------------------------------------------------------------ */
/* Password strength                                                   */
/* ------------------------------------------------------------------ */

export interface PasswordStrength {
  /** 0..4 */
  score: number;
  label: 'Too short' | 'Weak' | 'Fair' | 'Good' | 'Strong';
  /** The single most valuable thing the user could do next. */
  hint: string;
}

/**
 * A heuristic meter, not a security control.
 *
 * It exists to nudge, and nothing more — the actual entropy of a password is not something
 * a regex can measure (`P@ssw0rd!` scores 4 out of 4 here and is in every breach list ever
 * compiled). A real deployment pairs this with a server-side check against a corpus like
 * Have I Been Pwned's k-anonymity API. Shipping a green "Strong!" bar as if it were a
 * guarantee is the failure mode to avoid.
 */
export function getPasswordStrength(password: string): PasswordStrength {
  if (password.length < 8) {
    return { score: 0, label: 'Too short', hint: 'Use at least 8 characters.' };
  }

  let score = 1;
  if (password.length >= 12) score++;
  if (HAS_LETTER.test(password) && HAS_NUMBER.test(password)) score++;
  if (/[^a-zA-Z0-9]/.test(password)) score++;

  const labels: PasswordStrength['label'][] = ['Too short', 'Weak', 'Fair', 'Good', 'Strong'];

  const hint =
    password.length < 12
      ? 'Length beats complexity — a few more characters helps more than a symbol does.'
      : score < 4
        ? 'Add a symbol, or make it longer still.'
        : 'Looks good. A password manager beats memorising this.';

  return { score, label: labels[score] ?? 'Strong', hint };
}
