const { createHash, randomBytes } = require('node:crypto');

const hash = (token) => createHash('sha256').update(token).digest('hex');

// Returns the token for the cookie. It cannot be recovered from the database.
async function createSession(db, userName, ttlSeconds) {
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
async function readSession(db, token) {
  const { rows } = await db.query(
    'SELECT user_name FROM session WHERE token_hash = $1 AND revoked_at IS NULL AND expires_at > now()',
    [hash(token)],
  );
  return rows[0]?.user_name ?? null;
}

async function revokeSession(db, token) {
  await db.query('UPDATE session SET revoked_at = now() WHERE token_hash = $1 AND revoked_at IS NULL', [hash(token)]);
}

module.exports = { createSession, readSession, revokeSession };
