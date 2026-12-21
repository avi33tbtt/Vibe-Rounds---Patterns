// P4 exit (ND-26): import, define, run and read the stored run, on cohorts with a known truth.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { once } = require('node:events');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const pg = require('pg');
const { loadMigrations, migrate } = require('../../../db/migrate.js');
const { createApp } = require('../src/app.js');
const { runOne } = require('../src/runner.js');
const { evidenceOf } = require('../../../packages/core/patterns/evidence.js');
const { generateCohort } = require('../../../packages/core/patterns/cohort.js');

const url = process.env.TEST_DATABASE_URL;
const skip = !url && !process.env.CI ? 'set TEST_DATABASE_URL to a throwaway database' : false;

function bundleOf(cohort) {
  const code = (value) => ({ coding: [{ system: 's', code: value }] });
  const entry = cohort.patients.flatMap((p) => {
    const subject = { reference: `Patient/${p.id}` };
    return [
      { resourceType: 'Patient', id: p.id },
      ...p.a.map((t) => ({ resourceType: 'Condition', id: `${p.id}a`, subject, code: code('1'), onsetDateTime: t || undefined })),
      ...p.b.map((t) => ({ resourceType: 'MedicationRequest', id: `${p.id}b`, subject, medicationCodeableConcept: code('2'), authoredOn: t })),
      { resourceType: 'Observation', id: `${p.id}o`, subject, code: code('9'), effectiveDateTime: p.lastSeen },
    ];
  }).map((resource) => ({ resource }));
  return { resourceType: 'Bundle', entry };
}

test('end to end on planted, null and confounded cohorts (ND-11, ND-18, ND-26)', { skip }, async () => {
  assert.ok(url, 'TEST_DATABASE_URL is not set');
  const db = new pg.Client({ connectionString: url });
  await db.connect();
  const schema = `end_to_end_${process.pid}_${Date.now()}`;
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
    cookie = (await call('/api/sign-in', account)).headers.get('set-cookie').split(';')[0];
    const definition = { a: { system: 's', code: '1' }, b: { system: 's', code: '2' } };
    const { id } = await (await call('/api/patterns', { name: 'demo', definition })).json();

    const shares = {};
    for (const scenario of ['planted', 'null', 'confounded']) {
      const cohort = generateCohort({ scenario, patients: 1200, seed: 5, shortFollowUp: 40, undated: 35 });
      // The batch suffix is shared by every schema user, but the tables live in this throwaway schema.
      const sent = await call('/api/batches', { dataKind: 'synthetic', batchName: `e2e_${scenario}`, bundle: bundleOf(cohort) });
      assert.equal(sent.status, 202);
      const { batch } = await sent.json();
      await runOne(db);
      assert.equal((await call(`/api/patterns/${id}/versions/1/runs`, { batch })).status, 202);
      await runOne(db);
      const [run] = (await (await call(`/api/patterns/${id}/runs`)).json()).runs;
      const truth = evidenceOf(cohort.patients, { windowDays: 90, minFollowUpDays: 90 });
      assert.deepEqual([run.result.counts, run.result.share, run.result.interval], [truth.counts, truth.share, truth.interval]);
      assert.equal(run.result.counts['insufficient follow-up'], 40);
      // In the confounded run only one cell is under 5, so masking hides "unknown" as the second one.
      assert.equal(run.result.counts.unknown, scenario === 'confounded' ? '<5' : 35);
      shares[scenario] = run.result.share;
    }
    assert.ok(shares.planted > 0.5, `planted ${shares.planted}`);
    assert.ok(shares.null === null || shares.null < 0.03, `null ${shares.null}`); // about 1%, hidden when under 5
    assert.ok(shares.confounded > 0.015 && shares.confounded > (shares.null ?? 0), `confounding alone raises the crude share: ${shares.confounded}`);
    assert.equal((await (await call(`/api/patterns/${id}/runs`)).json()).runs.length, 3);
  } finally {
    server.close();
    await db.query(`DROP SCHEMA IF EXISTS ${schema} CASCADE`);
    await db.end();
  }
});
