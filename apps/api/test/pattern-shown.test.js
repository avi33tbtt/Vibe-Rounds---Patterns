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
const { definePattern } = require('../../../packages/core/patterns/definition.js');

const url = process.env.TEST_DATABASE_URL;
const skip = !url && !process.env.CI ? 'set TEST_DATABASE_URL to a throwaway database' : false;

test('a stored run can be shown unmasked once, and stays masked', { skip }, async () => {
  assert.ok(url, 'TEST_DATABASE_URL is not set');
  const db = new pg.Client({ connectionString: url });
  await db.connect();
  const schema = `pattern_shown_test_${process.pid}_${Date.now()}`;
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
    assert.equal((await call('/api/patterns/1/runs/1/shown', {})).status, 401);
    cookie = (await call('/api/sign-in', account)).headers.get('set-cookie').split(';')[0];
    const { batch } = await (await call('/api/batches', { dataKind: 'synthetic', batchName: 'planted', bundle: plantedBundle(16) })).json();
    await runOne(db);
    const made = definePattern({ a: { system: 'urn:viberounds:planted', code: 'A' }, b: { system: 'urn:viberounds:planted', code: 'B' } });
    const { rows: [{ id }] } = await db.query("INSERT INTO pattern (owner, name) VALUES ('tester', 'p') RETURNING id");
    await db.query('INSERT INTO pattern_version (pattern_id, version, definition, hash) VALUES ($1, 1, $2, $3)',
      [id, made.definition, made.hash]);
    await call(`/api/patterns/${id}/versions/1/runs`, { batch });
    await runOne(db);
    const { runs: [first] } = await (await call(`/api/patterns/${id}/runs`)).json();

    const asked = await (await call(`/api/patterns/${id}/runs/${first.id}/shown`, {})).json();
    await runOne(db);
    const job = await (await call(`/api/jobs/${asked.job}`)).json();
    assert.ok(job.result.someHidden); // the job row holds the masked result
    const open = await (await call(`/api/batches/${batch}/population/shown/${asked.job}`)).json();
    assert.ok(open.small.length && open.small.every((name) => open.counts[name] < 5));
    assert.equal(open.patientsWithA, Object.values(open.counts).reduce((sum, n) => sum + n, 0));
    assert.equal((await call(`/api/batches/${batch}/population/shown/${asked.job}`)).status, 404); // read once
    assert.equal((await (await call(`/api/patterns/${id}/runs`)).json()).runs.length, 1); // nothing new stored
    assert.equal((await call(`/api/patterns/${id}/runs/999/shown`, {})).status, 404);
    const audited = await db.query("SELECT 1 FROM vrp_audit_log WHERE detail->>'reveal' = 'true'");
    assert.ok(audited.rows.length >= 2);
  } finally {
    server.close();
    await db.query(`DROP SCHEMA ${schema} CASCADE`);
    await db.end();
  }
});
