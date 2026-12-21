const { pathToFileURL } = require('node:url');
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { once } = require('node:events');
const pg = require('pg');
const { loadMigrations, migrate } = require('../../../db/migrate.js');
const { createApp } = require('../src/app.js');
const { runOne } = require('../src/runner.js');

const url = process.env.TEST_DATABASE_URL;
const skip = !url && !process.env.CI ? 'set TEST_DATABASE_URL to a throwaway database' : false;

test('co-occurrence route: owner gets masked counts for one named element, audited', { skip }, async () => {
  assert.ok(url, 'TEST_DATABASE_URL is not set');
  const db = new pg.Client({ connectionString: url });
  await db.connect();
  const schema = `co_occurrence_test_${process.pid}_${Date.now()}`;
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
    cookie = (await call('/api/sign-in', account)).headers.get('set-cookie').split(';')[0];
    await db.query("INSERT INTO concept (system, code, display) VALUES ('s', 'A', 'Alpha'), ('s', 'B', 'Beta')");
    // 12 patients: A in the first 8, B in the first 6, an unnamed code in all.
    const entry = Array.from({ length: 12 }, (_, i) => [
      { resource: { resourceType: 'Patient', id: `p${i}` } },
      ...[i < 8 && 'A', i < 6 && 'B', 'unnamed'].filter(Boolean).map((code) => ({ resource: {
        resourceType: 'Condition', id: `${code}${i}`, subject: { reference: `Patient/p${i}` }, code: { coding: [{ system: 's', code }] }, onsetDateTime: code === 'B' ? '2020-02-01' : '2020-01-01',
      } })),
    ]).flat();
    const { batch } = await (await call('/api/batches',
      { dataKind: 'synthetic', batchName: 'co', bundle: { resourceType: 'Bundle', entry } })).json();
    await runOne(db);
    const path = `/api/batches/${batch}/co-occurrence`;
    assert.equal((await call(path, { system: 's', code: 'unnamed' })).status, 404);
    assert.equal((await call(path, {})).status, 404);
    const started = await call(path, { system: 's', code: 'A' });
    assert.equal(started.status, 202);
    const { job } = await started.json();
    await runOne(db);
    assert.deepEqual((await (await call(`/api/jobs/${job}`)).json()).result, {
      batch, element: { system: 's', code: 'A', meaning: 'Alpha' }, total: 12, selected: 8, compared: 1,
      elements: [{ system: 's', code: 'B', patients: 6, both: 6, share: 0.75, baseRate: 0.5, meaning: 'Beta' }],
    });
    const { rows } = await db.query("SELECT count(*)::int AS n FROM vrp_audit_log WHERE detail->>'job' = $1", [job]);
    assert.ok(rows[0].n >= 1);

    assert.equal((await call(`/api/batches/${batch}/timing`, { system: 's', code: 'unnamed' })).status, 404);
    const timed = await (await call(`/api/batches/${batch}/timing`, { system: 's', code: 'A' })).json();
    await runOne(db);
    const { rows: timing } = (await (await call(`/api/jobs/${timed.job}`)).json()).result;
    assert.deepEqual(timing, [{
      system: 's', code: 'B', fromKind: 'onset', toKind: 'onset', patients: 6, meaning: 'Beta',
      states: { before: 0, same: 0, after: 6, unknown: 0 },
      gaps: { before: { under30: 0, under365: 0, more: 0, unknown: 0 }, after: { under30: 0, under365: 6, more: 0, unknown: 0 } },
    }]);
  } finally {
    server.close();
    await db.query(`DROP SCHEMA IF EXISTS ${schema} CASCADE`);
    await db.end();
  }
});
