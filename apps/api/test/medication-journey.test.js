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

test('medication journey route: masked first and next medication, audited', { skip }, async () => {
  assert.ok(url, 'TEST_DATABASE_URL is not set');
  const db = new pg.Client({ connectionString: url });
  await db.connect();
  const schema = `journey_test_${process.pid}_${Date.now()}`;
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
    // 12 patients: A for all, then B for the first 6.
    const entry = Array.from({ length: 12 }, (_, i) => [
      { resource: { resourceType: 'Patient', id: `p${i}` } },
      ...[['A', '2020-01-01'], i < 6 && ['B', '2020-03-01']].filter(Boolean).map(([code, authoredOn]) => ({ resource: {
        resourceType: 'MedicationRequest', id: `${code}${i}`, subject: { reference: `Patient/p${i}` },
        medicationCodeableConcept: { coding: [{ system: 's', code }] }, authoredOn,
      } })),
    ]).flat();
    const { batch } = await (await call('/api/batches',
      { dataKind: 'synthetic', batchName: 'journey', bundle: { resourceType: 'Bundle', entry } })).json();
    await runOne(db);
    assert.equal((await call('/api/batches/999999/medication-journey', {})).status, 404);
    const started = await call(`/api/batches/${batch}/medication-journey`, {});
    assert.equal(started.status, 202);
    const { job } = await started.json();
    await runOne(db);
    const { result } = await (await call(`/api/jobs/${job}`)).json();
    const a = { system: 's', code: 'A', kind: 'recorded', meaning: 'Alpha' };
    const b = { system: 's', code: 'B', kind: 'recorded', meaning: 'Beta' };
    const rows = result.paths.map((r) => [r.first, r.next, r.patients, r.gaps]);
    assert.equal(result.any, 12);
    assert.equal(rows.length, 2);
    assert.deepEqual(rows.find((r) => r[1]), [[a], [b], 6, { under30: 0, under365: 6, more: 0 }]);
    assert.deepEqual(rows.find((r) => !r[1]), [[a], null, 6, null]);
    const openPaths = await (await call(`/api/batches/${batch}/medication-journey`, { reveal: true })).json();
    await runOne(db);
    const openJourney = await (await call(`/api/batches/${batch}/population/shown/${openPaths.job}`)).json();
    assert.equal(openJourney.paths.length, 2);
    const visits = await (await call(`/api/batches/${batch}/encounters`, {})).json();
    await runOne(db);
    const seen = (await (await call(`/api/jobs/${visits.job}`)).json()).result;
    assert.deepEqual([seen.total, seen.bands], [12, { none: 12, one: 0, few: 0, several: 0, many: 0 }]);
    const open = await (await call(`/api/batches/${batch}/encounters`, { reveal: true })).json();
    await runOne(db);
    const openSeen = await (await call(`/api/batches/${batch}/population/shown/${open.job}`)).json();
    assert.deepEqual([openSeen.total, openSeen.bands], [seen.total, seen.bands]);
    assert.equal((await call(`/api/batches/${batch}/population/shown/${open.job}`)).status, 404);
    const { rows: audit } = await db.query("SELECT count(*)::int AS n FROM vrp_audit_log WHERE detail->>'job' = $1", [job]);
    assert.ok(audit[0].n >= 1);
  } finally {
    server.close();
    await db.query(`DROP SCHEMA IF EXISTS ${schema} CASCADE`);
    await db.end();
  }
});
