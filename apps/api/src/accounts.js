// Named accounts beside the one shared sign-in (ND-31). Add one with:
//   ACCOUNT_PASSWORD=... npm run account -- <name> <admin|reviewer|user>
const { randomBytes, scrypt, timingSafeEqual } = require('node:crypto');
const { promisify } = require('node:util');
const { Buffer } = require('node:buffer');

const derive = promisify(scrypt);
const NAME = /^[a-z0-9._-]{1,40}$/;
const ROLES = ['admin', 'reviewer', 'user'];
const MIN_LENGTH = 12;

async function hashPassword(password, salt = randomBytes(16)) {
  return `scrypt$${salt.toString('base64url')}$${(await derive(password, salt, 32)).toString('base64url')}`;
}

async function addAccount(db, { name, role, password }, sharedName) {
  if (!NAME.test(name ?? '')) throw new Error('Name: 1 to 40 of a-z, 0-9, dot, dash or underscore');
  if (name === sharedName) throw new Error('That name belongs to the shared sign-in');
  if (!ROLES.includes(role)) throw new Error(`Role must be one of ${ROLES.join(', ')}`);
  if (typeof password !== 'string' || password.length < MIN_LENGTH) throw new Error(`Password needs ${MIN_LENGTH} characters or more`);
  // One statement: never an account without its role and password. The email is a placeholder; none is collected.
  await db.query(
    `WITH u AS (INSERT INTO app_user (issuer, subject, email, display_name)
                VALUES ('local', $1, $1 || '@local.invalid', $1) RETURNING id),
          r AS (INSERT INTO user_role (user_id, role) SELECT id, $2 FROM u)
     INSERT INTO local_password (user_id, password_hash) SELECT id, $3 FROM u`,
    [name, role, await hashPassword(password)]);
}

// Works for an unknown name too, taking about as long, so names cannot be probed.
async function checkPassword(db, name, password) {
  const { rows } = await db.query(
    `SELECT p.password_hash FROM app_user u JOIN local_password p ON p.user_id = u.id
     WHERE u.issuer = 'local' AND u.subject = $1 AND u.active`, [name]);
  const [, salt, hash] = (rows[0]?.password_hash ?? 'scrypt$AAAAAAAAAAAAAAAAAAAAAA$').split('$');
  const found = (await hashPassword(password, Buffer.from(salt, 'base64url'))).split('$')[2];
  return !!hash && timingSafeEqual(Buffer.from(found), Buffer.from(hash));
}

// The roles of an active named account; none means no access.
async function rolesOf(db, name) {
  const { rows } = await db.query(
    `SELECT r.role FROM app_user u JOIN user_role r ON r.user_id = u.id
     WHERE u.issuer = 'local' AND u.subject = $1 AND u.active ORDER BY r.role`, [name]);
  return rows.map((r) => r.role);
}

if (require.main === module) {
  require('dotenv/config');
  const pg = require('pg');
  const db = new pg.Client({ connectionString: process.env.DATABASE_URL });
  const [name, role] = process.argv.slice(2);
  db.connect()
    .then(() => addAccount(db, { name, role, password: process.env.ACCOUNT_PASSWORD }, process.env.APP_USERNAME))
    .then(() => console.log(`Added ${name} (${role})`))
    .catch((error) => {
      console.error(error.code === '23505' ? 'That name is taken' : error.message);
      process.exitCode = 1;
    })
    .finally(() => db.end());
}

module.exports = { addAccount, checkPassword, rolesOf };
