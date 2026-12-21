const { pathToFileURL } = require('node:url');
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { once } = require('node:events');
const pg = require('pg');
const { loadMigrations, migrate } = require('../../../db/migrate.js');
const { buildFixture } = require('../../../packages/core/fixture/syn001.js');
const { createApp } = require('../src/app.js');
const { runOne } = require('../src/runner.js');

const url = process.env.TEST_DATABASE_URL;
const skip = !url && !process.env.CI ? 'set TEST_DATABASE_URL to a throwaway database' : false;

test('batch route: sign-in and attestation needed, imports, audited', { skip }, async () => {
  assert.ok(url, 'TEST_DATABASE_URL is not set');
  const db = new pg.Client({ connectionString: url });
  await db.connect();
  const schema = `batch_route_test_${process.pid}_${Date.now()}`;
  const account = { username: 'tester', password: 'long-test-password' };
  const server = createApp({ db, ...account }).listen(0, '127.0.0.1');
  await once(server, 'listening');
  try {
    await db.query(`CREATE SCHEMA ${schema}`);
    await db.query(`SET search_path TO ${schema}`);
    await migrate(db, await loadMigrations(pathToFileURL(`${__dirname}/`.concat('../../../db/migrations/'))));
    let cookie = '';
    const call = (path, body) => fetch(`http://127.0.0.1:${(server.address()).port}${path}`, {
      method: body ? 'POST' : 'GET', headers: { 'content-type': 'application/json', cookie }, body: body && JSON.stringify(body),
    });
    const bundle = buildFixture();
    assert.equal((await call('/api/batches', { dataKind: 'synthetic', batchName: 'demo', bundle })).status, 401);
    cookie = (await call('/api/sign-in', account)).headers.get('set-cookie').split(';')[0];
    assert.equal((await call('/api/batches', { bundle })).status, 400);
    assert.equal((await call('/api/batches', { dataKind: 'synthetic', batchName: 'demo', bundle: {} })).status, 400);
    const sent = await call('/api/batches', { dataKind: 'synthetic', batchName: 'demo', bundle });
    assert.equal(sent.status, 202);
    const { batch, job } = await sent.json();
    await runOne(db);
    const status = await (await call(`/api/jobs/${job}`)).json();
    assert.deepEqual([status.state, status.result], ['done', { batch, stored: 246, problems: [] }]);
    assert.equal((await call('/api/batches', { dataKind: 'synthetic', batchName: 'DEMO', bundle })).status, 409);
    // Several files into one batch: the job starts with the request that does not say "more".
    const file = (id) => ({ resourceType: 'Bundle', entry: [
      { fullUrl: `urn:uuid:${id}`, resource: { resourceType: 'Patient', id } },
      { resource: { resourceType: 'Claim', id: `${id}c` } },
      { resource: { resourceType: 'Condition', id: `${id}d`, subject: { reference: `urn:uuid:${id}` } } },
    ] });
    const open = await call('/api/batches', { dataKind: 'synthetic', batchName: 'many', bundle: file('a'), more: true });
    assert.equal(open.status, 201);
    const many = await open.json();
    assert.deepEqual(many.skipped, { Claim: 1 });
    assert.equal((await call(`/api/batches/${many.batch}/parts`, { bundle: file('b'), more: true })).status, 201);
    const last = await call(`/api/batches/${many.batch}/parts`, { more: false });
    assert.equal(last.status, 202);
    const { job: second } = await last.json();
    assert.equal((await call(`/api/batches/${many.batch}/parts`, { bundle: file('c') })).status, 404);
    await runOne(db);
    assert.deepEqual((await (await call(`/api/jobs/${second}`)).json()).result, { batch: many.batch, stored: 4, problems: [] });

    const { rows } = await db.query("SELECT count(*)::int AS n FROM vrp_audit_log WHERE detail->>'batch' = $1", [batch]);
    assert.equal(rows[0].n, 1);
  } finally {
    server.close();
    await db.query(`DROP SCHEMA IF EXISTS ${schema} CASCADE`);
    await db.end();
  }
});
