// Exit check of plan section 14 (row P12.9): both or any, the comorbidity filter, and counts that agree
// between the element table and the three insight routes (ND-15). Invented records, not clinical content.
const { pathToFileURL } = require('node:url');
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { once } = require('node:events');
const path = require('node:path');
const pg = require('pg');
const { loadMigrations, migrate } = require('../../../db/migrate.js');
const { createApp } = require('../src/app.js');
const { upload } = require('./upload.js');
const { addJob } = require('../src/jobs.js');
const { runOne } = require('../src/runner.js');

const lab = { system: 'http://loinc.org', code: '4548-4' };
const x = { system: 'http://snomed.info/sct', code: '59621000' };
const other = { system: 'http://snomed.info/sct', code: '271737000' };

function bundle() {
  const who = (id) => ({ resourceType: 'Patient', id });
  const condition = (id, patient, { system, code }) => ({ resourceType: 'Condition', id,
    subject: { reference: `Patient/${patient}` }, code: { coding: [{ system, code }] }, onsetDateTime: '2020-01-01' });
  const value = (id, patient, date, number) => ({ resourceType: 'Observation', id, status: 'final',
    subject: { reference: `Patient/${patient}` }, code: { coding: [lab] }, effectiveDateTime: date,
    valueQuantity: { value: number, unit: '%' } });
  // P1 has both ticked elements, P2 both and a comorbidity, P3 only the condition, P4 only the lab.
  const resources = [who('P1'), who('P2'), who('P3'), who('P4'),
    condition('c1', 'P1', x), condition('c2', 'P2', x), condition('c3', 'P3', x), condition('c4', 'P2', other),
    value('o1', 'P1', '2020-02-01', 6), value('o2', 'P1', '2020-02-01', 6), // an exact repeat
    value('o3', 'P2', '2021-02-01', 7), value('o4', 'P4', '2022-02-01', 8)];
  return { resourceType: 'Bundle', type: 'collection', entry: resources.map((resource) => ({ resource })) };
}

const url = process.env.TEST_DATABASE_URL;
const skip = !url && !process.env.CI ? 'set TEST_DATABASE_URL to a throwaway database' : false;

test('insights exit: both or any, comorbidity filter, counts agree across views', { skip }, async () => {
  assert.ok(url, 'TEST_DATABASE_URL is not set');
  const db = new pg.Client({ connectionString: url });
  await db.connect();
  const schema = `insight_exit_test_${process.pid}_${Date.now()}`;
  const account = { username: 'tester', password: 'long-test-password' };
  const server = createApp({ db, ...account }).listen(0, '127.0.0.1');
  await once(server, 'listening');
  try {
    await db.query(`CREATE SCHEMA ${schema}`);
    await db.query(`SET search_path TO ${schema}`);
    await migrate(db, await loadMigrations(pathToFileURL(path.join(__dirname, '../../../db/migrations/'))));
    const batch = await upload(db, 'tester', 'synthetic', 'exit', 12, bundle());
    await addJob(db, 'tester', 'import', { batch, parts: 1, count: 12 });
    await runOne(db);
    const base = `http://127.0.0.1:${server.address().port}`;
    const signIn = await fetch(`${base}/api/sign-in`, {
      method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(account),
    });
    const cookie = signIn.headers.get('set-cookie').split(';')[0];
    const post = async (kind, body) => (await fetch(`${base}/api/batches/${batch}/insights/${kind}`, {
      method: 'POST', headers: { cookie, 'content-type': 'application/json' }, body: JSON.stringify(body),
    })).json();
    const table = await (await fetch(`${base}/api/batches/${batch}/elements`, { headers: { cookie } })).json();
    const inTable = ({ code }) => table.elements.find((e) => e.code === code).patients;

    // One element: both and any agree, and match the element table.
    for (const element of [lab, x]) {
      for (const mode of ['both', 'any']) {
        const one = await post('patients', { selected: [element], mode });
        assert.deepEqual([one.matched, one.total], [inTable(element), inTable(element)]);
      }
    }

    for (const [mode, ids, without] of [
      ['both', ['P1', 'P2'], ['P1']],
      ['any', ['P1', 'P2', 'P3', 'P4'], ['P1', 'P3', 'P4']],
    ]) {
      const body = { selected: [lab, x], mode };
      const { matched, comorbidities } = await post('comorbidities', body);
      assert.equal(matched, ids.length);
      assert.deepEqual(comorbidities.map((c) => [c.code, c.patients]), [[other.code, 1]]);
      for (const [excluded, left] of [[[], ids], [[other], without]]) {
        const list = await post('patients', { ...body, excluded });
        const data = await post('data', { ...body, excluded });
        assert.deepEqual([list.matched, list.total, list.patientIds], [ids.length, left.length, left]);
        assert.deepEqual([data.total, data.patientIds], [list.total, list.patientIds]);
        // Every remaining patient has data points, and nobody else does.
        const inData = new Set(data.series.flatMap((s) => s.points.map((p) => p.patientId)));
        assert.deepEqual([...inData].sort(), left);
      }
    }

    // The exact repeat is one data point, as in the element table.
    const data = await post('data', { selected: [lab], mode: 'both' });
    const points = data.series.flatMap((s) => s.points).length;
    assert.equal(points, 3);
    assert.equal(points, table.elements.find((e) => e.code === lab.code).dataPoints);
  } finally {
    server.close();
    await db.query(`DROP SCHEMA IF EXISTS ${schema} CASCADE`);
    await db.end();
  }
});
