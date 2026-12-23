// Exit check of phase P19 (row P19.16, plan section 20) on the synthetic fixture: from one patient element to its
// records, timeline lane and typed connections; a planted reason link shows and an unlinked treatment shows none;
// and the counts behind a network line carry their denominator, period and missing dates.
/* global structuredClone */
const { pathToFileURL } = require('node:url');
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { once } = require('node:events');
const pg = require('pg');
const { loadMigrations, migrate } = require('../../../db/migrate.js');
const { createApp } = require('../src/app.js');
const { runOne } = require('../src/runner.js');
const { buildFixture } = require('../../../packages/core/fixture/syn001.js');

const url = process.env.TEST_DATABASE_URL;
const skip = !url && !process.env.CI ? 'set TEST_DATABASE_URL to a throwaway database' : false;

const SNOMED = 'http://snomed.info/sct';
const RXNORM = 'http://www.nlm.nih.gov/research/umls/rxnorm';
const HYPERTENSION = `${SNOMED}|59621000`;
const LINKED = `${RXNORM}|314076`; // lisinopril, part E
const UNLINKED = `${RXNORM}|310798`; // hydrochlorothiazide, part D

// The fixture's one patient, five or more times over so counts are not hidden (ND-2). Planted: demo names, a
// recorded reason on one lisinopril request, and one condition with no date.
function planted(copies) {
  return Array.from({ length: copies }, (_, n) => {
    const own = (id) => `${n}-${id}`;
    const patient = { reference: `Patient/${own('SYN-001')}` };
    const resources = buildFixture().entry.map(({ resource }) => {
      const r = structuredClone(resource);
      r.id = own(r.id);
      for (const field of ['subject', 'patient']) if (r[field]) r[field] = patient;
      const coding = (r.code ?? r.medicationCodeableConcept ?? r.vaccineCode)?.coding?.[0];
      if (coding) coding.display = `Demo ${coding.code}`;
      if (r.id === own('E-1')) r.reasonReference = [{ reference: `Condition/${own('A-1')}` }];
      return r;
    });
    resources.push({ resourceType: 'Condition', id: own('U-1'), subject: patient,
      code: { coding: [{ system: SNOMED, code: 'UNDATED', display: 'Demo undated' }] } });
    return resources;
  }).flat().map((resource) => ({ resource }));
}

test('P19 exit: patient element to records, lane and typed links; evidence with its limits', { skip }, async () => {
  const db = new pg.Client({ connectionString: url });
  await db.connect();
  const schema = `p19exit_${process.pid}_${Date.now()}`;
  const account = { username: 'tester', password: 'long-test-password' };
  const server = createApp({ db, ...account }).listen(0, '127.0.0.1');
  await once(server, 'listening');
  try {
    await db.query(`CREATE SCHEMA ${schema}`);
    await db.query(`SET search_path TO ${schema}`);
    await migrate(db, await loadMigrations(pathToFileURL(`${__dirname}/`.concat('../../../db/migrations/'))));
    let cookie = '';
    const call = (route, body) => fetch(`http://127.0.0.1:${server.address().port}${route}`, {
      method: body ? 'POST' : 'GET', headers: { 'content-type': 'application/json', cookie }, body: body && JSON.stringify(body),
    });
    cookie = (await call('/api/sign-in', account)).headers.get('set-cookie').split(';')[0];
    const made = await call('/api/batches',
      { dataKind: 'synthetic', batchName: 'exit', bundle: { resourceType: 'Bundle', entry: planted(6) } });
    const { batch } = await made.json();
    await runOne(db);
    const read = async (path) => {
      const res = await call(`/api/batches/${batch}/patients/0-SYN-001/${path}`);
      assert.equal(res.status, 200, path);
      return res.json();
    };

    // One element: its records and its lane.
    const records = await read(`records?system=${encodeURIComponent(RXNORM)}&code=314076`);
    assert.ok(records.total > 0 && records.records.every((r) => r.start && r.timeKind));
    const { lanes } = await read('timeline');
    assert.ok(lanes.some((l) => `${l.system}|${l.code}` === LINKED));

    // Typed connections: the planted reason, and none for the other drug.
    const { edges, nodes } = await read('graph');
    assert.ok(edges.every((e) => e.type && e.source));
    assert.deepEqual(edges.filter((e) => e.type === 'reason').map((e) => [e.from, e.to, e.source]),
      [[LINKED, HYPERTENSION, 'recorded in the source file']]);
    assert.ok(!edges.some((e) => e.type === 'reason' && e.from === UNLINKED));
    assert.equal(nodes.find((n) => n.id === UNLINKED).background, true);

    // The trajectory keeps the undated condition apart.
    const { events, undated } = await read('trajectory');
    assert.ok(events.every((e, i) => e.code !== 'UNDATED' && (!i || events[i - 1].day <= e.day)));
    assert.deepEqual(undated.map((u) => [u.code, u.points]), [['UNDATED', 1]]);

    // What the Evidence lens reads for the line from hypertension.
    const { job } = await (await call(`/api/batches/${batch}/co-occurrence`, { system: SNOMED, code: '59621000' })).json();
    await runOne(db);
    const { state, result } = await (await call(`/api/jobs/${job}`)).json();
    assert.equal(state, 'done');
    assert.equal(result.selected, 6); // the denominator
    assert.ok(result.period.from && result.period.to);
    assert.equal(result.undated, 0);
    assert.equal(result.elements.find((e) => e.code === 'UNDATED').undated, 6);
  } finally {
    server.close();
    await db.query(`DROP SCHEMA IF EXISTS ${schema} CASCADE`);
    await db.end();
  }
});
