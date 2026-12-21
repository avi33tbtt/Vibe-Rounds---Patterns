const { test } = require('node:test');
const assert = require('node:assert/strict');
const { once } = require('node:events');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const pg = require('pg');
const { loadMigrations, migrate } = require('../../../db/migrate.js');
const { addAccount } = require('../src/accounts.js');
const { createApp } = require('../src/app.js');

const url = process.env.TEST_DATABASE_URL;
const skip = !url && !process.env.CI ? 'set TEST_DATABASE_URL to a throwaway database' : false;

test('named accounts: hashed, sign in with a role, switched off means out (ND-31)', { skip }, async () => {
  assert.ok(url, 'TEST_DATABASE_URL is not set');
  const db = new pg.Client({ connectionString: url });
  await db.connect();
  const schema = `accounts_${process.pid}_${Date.now()}`;
  const server = createApp({ db, username: 'tester', password: 'long-test-password' }).listen(0, '127.0.0.1');
  await once(server, 'listening');
  try {
    await db.query(`CREATE SCHEMA ${schema}`);
    await db.query(`SET search_path TO ${schema}`);
    await migrate(db, await loadMigrations(pathToFileURL(path.join(__dirname, '../../../db/migrations/'))));
    const ben = { name: 'ben', role: 'reviewer', password: 'bens-long-password' };
    await addAccount(db, ben, 'tester');
    for (const bad of [{ name: 'tester' }, { name: 'B en' }, { role: 'boss' }, { password: 'short' }]) {
      await assert.rejects(addAccount(db, { ...ben, name: 'cy', ...bad }, 'tester'));
    }
    await assert.rejects(addAccount(db, ben, 'tester'), /duplicate key/);
    const { rows } = await db.query('SELECT password_hash FROM local_password');
    assert.equal(rows.length, 1);
    assert.ok(!rows[0].password_hash.includes(ben.password));

    const call = (route, body, cookie = '') => fetch(`http://127.0.0.1:${server.address().port}${route}`, {
      method: body ? 'POST' : 'GET', headers: { 'content-type': 'application/json', cookie }, body: body && JSON.stringify(body),
    });
    assert.equal((await call('/api/sign-in', { username: 'ben', password: 'long-test-password' })).status, 401);
    const res = await call('/api/sign-in', { username: 'ben', password: ben.password });
    assert.equal(res.status, 200);
    const cookie = res.headers.get('set-cookie').split(';')[0];
    assert.deepEqual(await (await call('/api/me', undefined, cookie)).json(), { user: 'ben', role: 'reviewer' });
    await db.query('UPDATE app_user SET active = false');
    assert.equal((await call('/api/me', undefined, cookie)).status, 401);
    assert.equal((await call('/api/sign-in', { username: 'ben', password: ben.password })).status, 401);
  } finally {
    server.close();
    await db.query(`DROP SCHEMA IF EXISTS ${schema} CASCADE`);
    await db.end();
  }
});
