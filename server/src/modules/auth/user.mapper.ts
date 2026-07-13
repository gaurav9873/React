import type { RowDataPacket } from 'mysql2/promise';
import type { User, UserRole } from '../../types/api.ts';

/**
 * The raw shape MySQL hands back. It is snake_case because SQL convention is snake_case;
 * the API is camelCase because JS convention is camelCase. The mapper is the seam between
 * those two worlds, and keeping it explicit (rather than auto-camelising every row) means
 * the API contract cannot silently change just because someone renamed a column.
 */
export interface UserRow extends RowDataPacket {
  id: number;
  name: string;
  email: string;
  password_hash: string;
  role: UserRole;
  avatar_url: string | null;
  created_at: Date;
}

/**
 * Note what is *absent* from the return type: `password_hash`. The mapper is the choke
 * point that guarantees a hash can never be accidentally serialised into a response —
 * which is exactly how it happens in real breaches: someone writes `res.json(userRow)` in a
 * hurry and the whole table's hashes go out over the wire.
 */
export function toUser(row: UserRow): User {
  return {
    id: row.id,
    name: row.name,
    email: row.email,
    role: row.role,
    avatarUrl: row.avatar_url,
    createdAt: row.created_at.toISOString(),
  };
}
