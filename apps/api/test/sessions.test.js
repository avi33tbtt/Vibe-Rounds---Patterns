const { pathToFileURL } = require('node:url');
const { test } = require('node:test');
const assert = require('node:assert/strict');
const pg = require('pg');
const { loadMigrations, migrate } = require('../../../db/migrate.js');
const { createSession, readSession, revokeSession } = require('../src/sessions.js');

const url = process.env.TEST_DATABASE_URL;
const skip = !url && !process.env.CI ? 'set TEST_DATABASE_URL to a throwaway database' : false;

test('sessions: create, read, expire, revoke; the token itself is not stored', { skip }, async () => {
  assert.ok(url, 'TEST_DATABASE_URL is not set');
  const db = new pg.Client({ connectionString: url });
  await db.connect();
  const schema = `session_test_${process.pid}_${Date.now()}`;
  try {
    await db.query(`CREATE SCHEMA ${schema}`);
    await db.query(`SET search_path TO ${schema}`);
    await migrate(db, await loadMigrations(pathToFileURL(`${__dirname}/`.concat('../../../db/migrations/'))));

    const token = await createSession(db, 'tester', 60);
    assert.equal(await readSession(db, token), 'tester');
    assert.equal(await readSession(db, 'not-a-token'), null);
    const { rows } = await db.query('SELECT token_hash FROM session');
    assert.notEqual(rows[0].token_hash, token);

    const other = await createSession(db, 'tester', 60);
    await revokeSession(db, token);
    assert.equal(await readSession(db, token), null);
    assert.equal(await readSession(db, other), 'tester');

    await db.query("UPDATE session SET expires_at = now() - interval '1 second'");
    assert.equal(await readSession(db, other), null);
    await assert.rejects(createSession(db, 'tester', 0), /positive/);
  } finally {
    await db.query(`DROP SCHEMA IF EXISTS ${schema} CASCADE`);
    await db.end();
  }
});
