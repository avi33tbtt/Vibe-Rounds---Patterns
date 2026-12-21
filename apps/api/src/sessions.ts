import { createHash, randomBytes } from 'node:crypto';

export type Db = { query: (text: string, values?: unknown[]) => Promise<{ rows: any[] }> };

const hash = (token: string) => createHash('sha256').update(token).digest('hex');

// Returns the token for the cookie. It cannot be recovered from the database.
export async function createSession(db: Db, userName: string, ttlSeconds: number): Promise<string> {
  if (!Number.isInteger(ttlSeconds) || ttlSeconds <= 0) throw new Error('Session lifetime must be a positive whole number of seconds');
  const token = randomBytes(32).toString('base64url');
  await db.query('DELETE FROM session WHERE expires_at <= now()');
  await db.query(
    'INSERT INTO session (token_hash, user_name, expires_at) VALUES ($1, $2, now() + make_interval(secs => $3))',
    [hash(token), userName, ttlSeconds],
  );
  return token;
}

// The user name of a live session, or null if the token is unknown, expired or revoked.
export async function readSession(db: Db, token: string): Promise<string | null> {
  const { rows } = await db.query(
    'SELECT user_name FROM session WHERE token_hash = $1 AND revoked_at IS NULL AND expires_at > now()',
    [hash(token)],
  );
  return rows[0]?.user_name ?? null;
}

export async function revokeSession(db: Db, token: string): Promise<void> {
  await db.query('UPDATE session SET revoked_at = now() WHERE token_hash = $1 AND revoked_at IS NULL', [hash(token)]);
}
