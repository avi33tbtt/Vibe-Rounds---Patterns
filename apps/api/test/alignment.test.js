const { test } = require('node:test');
const assert = require('node:assert/strict');
const { once } = require('node:events');
const process = require('node:process');
const { pathToFileURL } = require('node:url');
const pg = require('pg');
const { loadMigrations, migrate } = require('../../../db/migrate.js');
const { plantedBundle } = require('../../../packages/core/fixture/planted.js');
const { createApp } = require('../src/app.js');
const { runOne } = require('../src/runner.js');

const url = process.env.TEST_DATABASE_URL;
const skip = !url && !process.env.CI ? 'set TEST_DATABASE_URL to a throwaway database' : false;

test('two journeys are aligned for the batch owner only', { skip }, async () => {
  assert.ok(url, 'TEST_DATABASE_URL is not set');
  const db = new pg.Client({ connectionString: url });
  await db.connect();
  const schema = `alignment_test_${process.pid}_${Date.now()}`;
  const account = { username: 'tester', password: 'long-test-password' };
  const server = createApp({ db, ...account }).listen(0, '127.0.0.1');
  await once(server, 'listening');
  try {
    await db.query(`CREATE SCHEMA ${schema}`);
    await db.query(`SET search_path TO ${schema}`);
    await migrate(db, await loadMigrations(pathToFileURL(`${__dirname}/`.concat('../../../db/migrations/'))));
    let cookie = '';
    const call = (path, body) => fetch(`http://127.0.0.1:${server.address().port}${path}`, {
      method: body ? 'POST' : 'GET', headers: { 'content-type': 'application/json', cookie }, body: body && JSON.stringify(body),
    });
    assert.equal((await call('/api/batches/1/patients/a/alignment?other=b')).status, 401);
    cookie = (await call('/api/sign-in', account)).headers.get('set-cookie').split(';')[0];
    const { batch } = await (await call('/api/batches', { dataKind: 'synthetic', batchName: 'planted', bundle: plantedBundle(40) })).json();
    await runOne(db);
    const { patients } = await (await call(`/api/batches/${batch}/patients`)).json();
    const [a, b] = patients.map((p) => p.patientId);
    const path = `/api/batches/${batch}/patients/${a}/alignment`;
    const found = await (await call(`${path}?other=${b}`)).json();
    assert.ok(found.rows.length && found.distance >= 0 && found.distance <= 1);
    assert.equal((await call(`${path}?other=${a}`)).status, 400);
    assert.equal((await call(`${path}?other=nobody`)).status, 404);
    assert.equal((await call(`/api/batches/999/patients/${a}/alignment?other=${b}`)).status, 404);
  } finally {
    server.close();
    await db.query(`DROP SCHEMA ${schema} CASCADE`);
    await db.end();
  }
});
