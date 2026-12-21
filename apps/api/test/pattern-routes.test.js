const { test } = require('node:test');
const assert = require('node:assert/strict');
const { once } = require('node:events');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const pg = require('pg');
const { loadMigrations, migrate } = require('../../../db/migrate.js');
const { createApp } = require('../src/app.js');

const url = process.env.TEST_DATABASE_URL;
const skip = !url && !process.env.CI ? 'set TEST_DATABASE_URL to a throwaway database' : false;

test('patterns: versioned, never edited, sign-in needed', { skip }, async () => {
  assert.ok(url, 'TEST_DATABASE_URL is not set');
  const db = new pg.Client({ connectionString: url });
  await db.connect();
  const schema = `pattern_test_${process.pid}_${Date.now()}`;
  const account = { username: 'tester', password: 'long-test-password' };
  const server = createApp({ db, ...account }).listen(0, '127.0.0.1');
  await once(server, 'listening');
  try {
    await db.query(`CREATE SCHEMA ${schema}`);
    await db.query(`SET search_path TO ${schema}`);
    await migrate(db, await loadMigrations(pathToFileURL(path.join(__dirname, '../../../db/migrations/'))));
    let cookie = '';
    const call = (route, body) => fetch(`http://127.0.0.1:${server.address().port}${route}`, {
      method: body ? 'POST' : 'GET', headers: { 'content-type': 'application/json', cookie }, body: body && JSON.stringify(body),
    });
    const definition = { a: { system: 's', code: '1' }, b: { system: 's', code: '2' } };
    assert.equal((await call('/api/patterns')).status, 401);
    cookie = (await call('/api/sign-in', account)).headers.get('set-cookie').split(';')[0];
    assert.equal((await call('/api/patterns', { name: 'x', definition: {} })).status, 400);
    const { id } = await (await call('/api/patterns', { name: 'demo', definition })).json();
    const versions = `/api/patterns/${id}/versions`;
    assert.equal((await call(versions, { definition })).status, 409);
    assert.equal((await (await call(versions, { definition: { ...definition, windowDays: 30 } })).json()).version, 2);
    assert.equal((await call('/api/patterns/999/versions', { definition })).status, 404);
    const { patterns } = await (await call('/api/patterns')).json();
    assert.deepEqual(patterns.map((p) => [p.version, p.definition.windowDays]), [[1, 90], [2, 30]]);
    await assert.rejects(db.query('UPDATE pattern_version SET hash = hash'), /append only/);
    await assert.rejects(db.query('DELETE FROM pattern_version'), /append only/);
  } finally {
    server.close();
    await db.query(`DROP SCHEMA IF EXISTS ${schema} CASCADE`);
    await db.end();
  }
});
