const UNIT_MS: Record<string, number> = {
  ms: 1,
  s: 1000,
  m: 60_000,
  h: 3_600_000,
  d: 86_400_000,
};

/**
 * Turns `"15m"` / `"7d"` / `"900s"` into milliseconds.
 *
 * We hand-roll this instead of pulling in `ms` because it is six lines, and because a
 * silent `undefined` from a mis-typed unit would set a cookie's `maxAge` to NaN — which
 * browsers treat as a *session* cookie. A throw is much easier to debug than "users are
 * mysteriously logged out when they close the tab".
 */
export function parseDuration(input: string): number {
  const match = /^(\d+)(ms|s|m|h|d)$/.exec(input.trim());
  if (!match) {
    throw new Error(`Invalid duration "${input}". Expected e.g. 15m, 7d, 900s.`);
  }
  const [, amount, unit] = match;
  return Number(amount) * (UNIT_MS[unit as string] ?? 1);
}
