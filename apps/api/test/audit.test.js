const { pathToFileURL } = require('node:url');
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { once } = require('node:events');
const pg = require('pg');
const { loadMigrations, migrate } = require('../../../db/migrate.js');
const { createApp } = require('../src/app.js');
const { writeAudit } = require('../src/audit.js');

const account = { username: 'tester', password: 'long-test-password' };

async function signIn(db, body, path = '/api/sign-in') {
  const server = createApp({ db, ...account }).listen(0, '127.0.0.1');
  await once(server, 'listening');
  try {
    return await fetch(`http://127.0.0.1:${(server.address()).port}${path}`, {
      method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body),
    });
  } finally {
    server.close();
  }
}

test('sign-ins, failures and refusals each write one line, without the typed text or address path', async () => {
  const lines = [];
  const db = { async query(text, values = []) { if (text.includes('vrp_audit_log')) lines.push(values); return { rows: [] }; } };
  await signIn(db, account);
  await signIn(db, { ...account, password: 'wrong-secret' });
  await signIn(db, {}, '/api/patient/CASE-1');
  assert.deepEqual(lines.map((l) => l.slice(0, 4)), [
    ['tester', 'POST', '/api/sign-in', 200],
    [null, 'POST', '/api/sign-in', 401],
    [null, 'POST', '(no route)', 401],
  ]);
  assert.doesNotMatch(JSON.stringify(lines), /wrong-secret|CASE-1|long-test-password/);
});

test('if the line cannot be saved, nothing is given out', async () => {
  const db = { async query(text) { if (text.includes('vrp_audit_log')) throw new Error('full disk'); return { rows: [] }; } };
  const res = await signIn(db, account);
  assert.equal(res.status, 500);
  assert.equal(res.headers.get('set-cookie'), null);
});

const url = process.env.TEST_DATABASE_URL;
const skip = !url && !process.env.CI ? 'set TEST_DATABASE_URL to a throwaway database' : false;

test('audit lines cannot be changed or removed', { skip }, async () => {
  assert.ok(url, 'TEST_DATABASE_URL is not set');
  const db = new pg.Client({ connectionString: url });
  await db.connect();
  const schema = `audit_test_${process.pid}_${Date.now()}`;
  try {
    await db.query(`CREATE SCHEMA ${schema}`);
    await db.query(`SET search_path TO ${schema}`);
    await migrate(db, await loadMigrations(pathToFileURL(`${__dirname}/`.concat('../../../db/migrations/'))));
    await writeAudit(db, { user: 'tester', method: 'GET', route: '/api/me', status: 200, address: null, detail: { n: 1 } });
    for (const sql of ['UPDATE vrp_audit_log SET status = 0', 'DELETE FROM vrp_audit_log', 'TRUNCATE vrp_audit_log']) {
      await assert.rejects(db.query(sql), /append only/);
    }
  } finally {
    await db.query(`DROP SCHEMA IF EXISTS ${schema} CASCADE`);
    await db.end();
  }
});
