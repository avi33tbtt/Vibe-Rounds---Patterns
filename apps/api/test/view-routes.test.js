const { pathToFileURL } = require('node:url');
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { once } = require('node:events');
const path = require('node:path');
const pg = require('pg');
const { loadMigrations, migrate } = require('../../../db/migrate.js');
const { buildFixture } = require('../../../packages/core/fixture/syn001.js');
const { createApp } = require('../src/app.js');
const { upload } = require('./upload.js');
const { addJob } = require('../src/jobs.js');
const { runOne } = require('../src/runner.js');

const url = process.env.TEST_DATABASE_URL;
const skip = !url && !process.env.CI ? 'set TEST_DATABASE_URL to a throwaway database' : false;

test('view routes: owner only, counts agree, audited', { skip }, async () => {
  assert.ok(url, 'TEST_DATABASE_URL is not set');
  const db = new pg.Client({ connectionString: url });
  await db.connect();
  const schema = `view_route_test_${process.pid}_${Date.now()}`;
  const account = { username: 'tester', password: 'long-test-password' };
  const server = createApp({ db, ...account }).listen(0, '127.0.0.1');
  await once(server, 'listening');
  try {
    await db.query(`CREATE SCHEMA ${schema}`);
    await db.query(`SET search_path TO ${schema}`);
    await migrate(db, await loadMigrations(pathToFileURL(path.join(__dirname, '../../../db/migrations/'))));
    const batch = await upload(db, 'tester', 'synthetic', 'demo', 246, buildFixture());
    await addJob(db, 'tester', 'import', { batch, parts: 1, count: 246 });
    await runOne(db);
    const other = await upload(db, 'someone', 'synthetic', 'theirs', 246, buildFixture());
    let cookie = '';
    const base = `http://127.0.0.1:${server.address().port}`;
    const get = (route) => fetch(base + route, { headers: { cookie } });
    const json = async (route) => (await get(route)).json();
    assert.equal((await get(`/api/batches/${batch}/elements`)).status, 401);
    const signIn = await fetch(`${base}/api/sign-in`, {
      method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(account),
    });
    cookie = signIn.headers.get('set-cookie').split(';')[0];
    assert.equal((await get(`/api/batches/${other}/elements`)).status, 404);
    assert.equal((await get('/api/batches/abc/elements')).status, 404);

    // Only the owner's batches are listed.
    assert.deepEqual((await json('/api/batches')).batches.map((b) => b.name), ['demo']);

    // Element dictionary (R1, R4).
    const all = await json(`/api/batches/${batch}/elements`);
    assert.deepEqual(all.totals, { records: 245, dataPoints: 244, patients: 1, elements: 21 });
    assert.equal(all.elements.length, 21);
    const diagnoses = await json(`/api/batches/${batch}/elements?class=clinical%20condition,pregnancy`);
    assert.equal(diagnoses.elements.length, 3);

    // Patient list and summary agree with the batch totals (R4).
    const counts = { patientId: 'SYN-001', records: 245, dataPoints: 244, elements: 21 };
    assert.deepEqual(await json(`/api/batches/${batch}/patients`), { total: 1, offset: 0, patients: [counts] });
    assert.deepEqual(await json(`/api/batches/${batch}/patients/SYN-001`), counts);
    // Search by part of an id, any case; wildcards are plain text.
    assert.deepEqual(await json(`/api/batches/${batch}/patients?search=syn-0&limit=1`), { total: 1, offset: 0, patients: [counts] });
    assert.deepEqual(await json(`/api/batches/${batch}/patients?search=%25`), { total: 0, offset: 0, patients: [] });
    assert.equal((await get(`/api/batches/${batch}/patients/nobody`)).status, 404);

    // Conditions and treatments by class (R1).
    const route = `/api/batches/${batch}/patients/SYN-001/conditions-treatments`;
    const view = await json(route);
    const codes = (groups) => groups.map((g) => [g.class, g.elements.map((e) => e.code)]);
    assert.deepEqual(codes(view.conditions),
      [['clinical condition', ['271737000', '59621000']], ['pregnancy', ['72892002']]]);
    assert.deepEqual(view.treatments.flatMap((g) => g.elements.map((e) => e.code)).sort(),
      // Immunizations and procedures on no list are included too (ND-43).
      ['104326007', '117010004', '140', '310798', '314076', '314098000', '44608003', '47758006', '76601001']);
    assert.deepEqual(view.conditions[1].elements[0].dates,
      [{ timeKind: 'onset', first: '2017-02-01', last: '2023-03-01' }]);
    assert.ok(view.unidentified.some((g) => g.reason === 'no code'));
    assert.ok((await json(`${route}?class=all`)).conditions.some((g) => g.class === 'social determinant'));

    // Labs: flag source, rounding and paging (R6, R7, R13).
    const labs = (code) => `/api/batches/${batch}/patients/SYN-001/labs?system=http://loinc.org&code=${code}`;
    assert.deepEqual((await json(labs('4548-4'))).rows.map((r) => [r.source, r.flag]),
      [['none', null], ['result flag', 'H'], ['stored range', 'high']]);
    assert.equal((await json(labs('18262-6'))).rows[0].change, '40.21');
    const first = await json(labs('2339-0'));
    assert.deepEqual([first.total, first.rows.length, first.rows[0].time], [210, 200, '2024-07-28']);
    assert.equal((await json(`${labs('2339-0')}&offset=200`)).rows.length, 10);

    // Linked and background treatments (R2). Names are placeholders; unnamed elements are never paired.
    const pairsRoute = `/api/batches/${batch}/patients/SYN-001/treatment-pairs`;
    assert.deepEqual((await json(pairsRoute)).linked, []);
    for (const [system, code] of [['http://snomed.info/sct', '59621000'],
      ['http://www.nlm.nih.gov/research/umls/rxnorm', '310798'],
      ['http://www.nlm.nih.gov/research/umls/rxnorm', '314076']]) {
      await db.query('INSERT INTO concept VALUES ($1, $2, $3)', [system, code, `Placeholder ${code}`]);
    }
    const pairs = await json(pairsRoute);
    assert.deepEqual(pairs.linked.map((p) => [p.treatment.code, p.days]), [['314076', 7]]);
    assert.deepEqual(pairs.background.map((t) => t.code), ['310798']);
    assert.match(pairs.notLinked[0].reason, /already started/);

    // Saved investigations keep state only, for the owner only, and are audited.
    const save = (id, body) => fetch(`${base}/api/batches/${id}/investigations`, {
      method: 'POST', headers: { cookie, 'content-type': 'application/json' }, body: JSON.stringify(body),
    });
    const [one, two] = (await json(`/api/batches/${batch}/elements`)).elements.filter((e) => e.identified)
      .map(({ system, code }) => ({ system, code }));
    const wanted = { name: 'First look', element: one, linked: two, lens: 'evidence', mode: 'signal' };
    assert.equal((await save(batch, { ...wanted, results: [1] })).status, 201);
    assert.equal((await save(other, wanted)).status, 404);
    assert.equal((await save(batch, { ...wanted, lens: 'nope' })).status, 400);
    assert.equal((await save(batch, { ...wanted, linked: one })).status, 404);
    const [kept] = (await json(`/api/batches/${batch}/investigations`)).investigations;
    assert.deepEqual(kept.state, { element: one, linked: two, lens: 'evidence', mode: 'signal' });
    assert.equal((await get(`/api/batches/${other}/investigations`)).status, 404);
    const audited = await db.query(`SELECT 1 FROM vrp_audit_log WHERE detail ? 'investigation'`);
    assert.equal(audited.rows.length, 1);

    // Timeline (R3): two pregnancies are two bars; repeated one-offs are ticks.
    const { lanes } = await json(`/api/batches/${batch}/patients/SYN-001/timeline`);
    const laneOf = (code) => lanes.find((l) => l.code === code);
    assert.equal(laneOf('72892002').bars.length, 2);
    assert.deepEqual([laneOf('76601001').bars.length, laneOf('76601001').ticks.length], [0, 4]);

    // Events (R8): five procedures at one time are one node; a zero-length prescription is one event.
    const { nodes } = await json(`/api/batches/${batch}/patients/SYN-001/events`);
    assert.equal(nodes.find((n) => n.time === '2023-03-20T09:00:00Z').count, 5);
    assert.deepEqual(nodes.find((n) => n.time === '2021-03-17').events.map((e) => e.what), ['recorded']);

    // Population tables: a group of 5 is shown, a group of 1 is masked, no dates (ND-2).
    const subject = (n) => ({ reference: `Patient/P${n}` });
    const condition = (id, n, code) => ({
      resourceType: 'Condition', id, subject: subject(n), onsetDateTime: '2020-01-01',
      code: { coding: [{ system: 'http://snomed.info/sct', code }] },
    });
    const people = [1, 2, 3, 4, 5].flatMap((n) => [{ resourceType: 'Patient', id: `P${n}` }, condition(`c${n}`, n, '59621000')]);
    const rareLab = { resourceType: 'Observation', id: 'o1', subject: subject(1), effectiveDateTime: '2020-01-01',
      code: { coding: [{ system: 'http://loinc.org', code: '4548-4' }] }, valueQuantity: { value: 6, unit: '%' } };
    const entry = [...people, condition('rare', 1, '271737000'), rareLab].map((resource) => ({ resource }));
    const crowd = await upload(db, 'tester', 'synthetic', 'crowd', entry.length, { resourceType: 'Bundle', type: 'collection', entry });
    await addJob(db, 'tester', 'import', { batch: crowd, parts: 1, count: entry.length });
    await runOne(db);
    const population = await json(`/api/batches/${crowd}/population/conditions-treatments`);
    assert.deepEqual(population.conditions[0].elements.map((e) => [e.code, e.patients, e.records, e.dates]),
      [['271737000', '<5', null, undefined], ['59621000', 5, 5, undefined]]);
    // Shown to the owner on request, marked and audited (ND-57). Off unless asked for.
    const shown = await json(`/api/batches/${crowd}/population/conditions-treatments?reveal=1`);
    assert.deepEqual(shown.conditions[0].elements.map((e) => [e.code, e.patients, e.records, e.small]),
      [['271737000', 1, 1, true], ['59621000', 5, 5, undefined]]);
    const seen = await db.query("SELECT 1 FROM vrp_audit_log WHERE detail->>'reveal' = 'true'");
    assert.equal(seen.rows.length, 1);
    const labOf = (body) => body.observations.flatMap((g) => g.elements).map((e) => [e.patients, e.small]);
    assert.deepEqual([labOf(population), labOf(shown)], [[['<5', undefined]], [[1, true]]]);
    const posted = await (await fetch(`${base}/api/batches/${crowd}/population/conditions-treatments`, {
      method: 'POST', headers: { cookie, 'content-type': 'application/json' }, body: JSON.stringify({ reveal: true }),
    })).json();
    assert.deepEqual(posted, shown);
    // Observations are on Population too, so labs are not left out.
    const whole = await json(`/api/batches/${batch}/population/conditions-treatments`);
    assert.ok(whole.observations.some((g) => g.class === 'Labs and measurements' && g.elements.some((e) => e.code === '4548-4')));

    // Population pairs run as a job; a pair seen in 1 patient is masked (ND-2, R2).
    const started = await fetch(`${base}/api/batches/${batch}/population/treatment-pairs`, { method: 'POST', headers: { cookie } });
    assert.equal(started.status, 202);
    const { job } = await started.json();
    await runOne(db);
    const { state, result } = await json(`/api/jobs/${job}`);
    assert.equal(state, 'done');
    // Only hypertension has a name here, with one drug after it and one before.
    assert.deepEqual(result.pairs.map((p) => p.treatment.code), ['310798', '314076']);
    assert.ok(result.pairs.every((p) => p.followedBy === '<5' && p.startedBefore === '<5'));

    // Shown pair counts (ND-57): the stored result stays masked, the true one is read once.
    const asked = await (await fetch(`${base}/api/batches/${batch}/population/treatment-pairs`, {
      method: 'POST', headers: { cookie, 'content-type': 'application/json' }, body: JSON.stringify({ reveal: true }),
    })).json();
    await runOne(db);
    assert.deepEqual((await json(`/api/jobs/${asked.job}`)).result, result);
    assert.equal((await get(`/api/batches/${crowd}/population/shown/${asked.job}`)).status, 404); // another batch
    const open = await json(`/api/batches/${batch}/population/shown/${asked.job}`);
    assert.ok(open.pairs.every((p) => Number.isInteger(p.followedBy) && p.followedBySmall && p.startedBeforeSmall));
    assert.equal((await get(`/api/batches/${batch}/population/shown/${asked.job}`)).status, 404); // read once

    // Element detail of a group of 1: nothing is stored about it, and the owner can read it once.
    const detail = await (await fetch(`${base}/api/batches/${crowd}/population/element`, {
      method: 'POST', headers: { cookie, 'content-type': 'application/json' },
      body: JSON.stringify({ system: 'http://snomed.info/sct', code: '271737000', reveal: true }),
    })).json();
    await runOne(db);
    assert.equal((await json(`/api/jobs/${detail.job}`)).result.patients, '<5');
    const rare = await json(`/api/batches/${crowd}/population/shown/${detail.job}`);
    assert.deepEqual([rare.patients, rare.small, rare.years], [1, true, [{ name: '2020', patients: 1, small: true }]]);
    assert.deepEqual(rare.goesWith.map((e) => [e.code, e.patients, e.small]),
      [['59621000', 1, true]]);

    // Coverage asked shown: 4 of the 5 have no numeric result, which the masked one hides.
    const gaps = await (await fetch(`${base}/api/batches/${crowd}/population/coverage`, {
      method: 'POST', headers: { cookie, 'content-type': 'application/json' }, body: JSON.stringify({ reveal: true }),
    })).json();
    await runOne(db);
    const labGap = (body) => body.gaps.find((g) => g.name.startsWith('No numeric'));
    assert.equal(labGap((await json(`/api/jobs/${gaps.job}`)).result).patients, null);
    assert.deepEqual(labGap(await json(`/api/batches/${crowd}/population/shown/${gaps.job}`)),
      { name: 'No numeric lab or observation result', patients: 4, small: true });

    // Burden asked shown: the one patient with two conditions is listed, marked.
    const load = await (await fetch(`${base}/api/batches/${crowd}/population/burden`, {
      method: 'POST', headers: { cookie, 'content-type': 'application/json' }, body: JSON.stringify({ reveal: true }),
    })).json();
    await runOne(db);
    assert.deepEqual((await json(`/api/jobs/${load.job}`)).result.combinations, []);
    const burden = await json(`/api/batches/${crowd}/population/shown/${load.job}`);
    assert.deepEqual(burden.perPatient, [{ name: '1', patients: 4, small: true }, { name: '2', patients: 1, small: true }]);
    assert.deepEqual(burden.combinations.map((c) => [c.elements.map((e) => e.code), c.patients, c.small]),
      [[['271737000', '59621000'], 1, true]]);

    // Overview asked shown: the condition of one patient is listed, marked.
    const over = await (await fetch(`${base}/api/batches/${crowd}/population/overview`, {
      method: 'POST', headers: { cookie, 'content-type': 'application/json' }, body: JSON.stringify({ reveal: true }),
    })).json();
    await runOne(db);
    const firstAges = (body) => body.byAge.conditions.map((c) => [c.code, c.patients, c.small]);
    assert.deepEqual(firstAges((await json(`/api/jobs/${over.job}`)).result), [['59621000', 5, undefined]]);
    const full = await json(`/api/batches/${crowd}/population/shown/${over.job}`);
    assert.deepEqual(firstAges(full), [['59621000', 5, undefined], ['271737000', 1, true]]);

    const asShown = async (route) => {
      const { job: id } = await (await fetch(`${base}/api/batches/${crowd}/${route}`, {
        method: 'POST', headers: { cookie, 'content-type': 'application/json' }, body: JSON.stringify({ reveal: true }),
      })).json();
      await runOne(db);
      const stored = (await json(`/api/jobs/${id}`)).result;
      return [stored, await json(`/api/batches/${crowd}/population/shown/${id}`)];
    };
    // Lab summary: a test of 1 patient is left out of the masked one and listed, marked, in the shown one.
    const [fewTests, allTests] = await asShown('population/labs');
    assert.deepEqual([fewTests.tests, allTests.tests.map((t) => [t.code, t.patients, t.small])], [[], [['4548-4', 1, true]]]);

    // Heatmaps: the condition of 1 patient gets a row and a pair count only when asked shown.
    const [fewMaps, allMaps] = await asShown('population/groups');
    const listed = (m) => m.conditions.list.map((c) => c.code);
    assert.deepEqual([listed(fewMaps), listed(allMaps)], [['59621000'], ['59621000', '271737000']]);
    assert.deepEqual(allMaps.conditions.pairs, [[5, 1], [1, 1]]);
    assert.deepEqual(allMaps.conditions.years, { columns: ['2020'], rows: [[5], [1]] });

    const { rows } = await db.query(
      "SELECT count(*)::int AS n FROM vrp_audit_log WHERE detail->>'batch' = $1", [batch]);
    assert.ok(rows[0].n >= 2);
  } finally {
    server.close();
    await db.query(`DROP SCHEMA IF EXISTS ${schema} CASCADE`);
    await db.end();
  }
});

test('patient records of one element: dated in order with their time kind, owner only, audited', { skip }, async () => {
  assert.ok(url, 'TEST_DATABASE_URL is not set');
  const db = new pg.Client({ connectionString: url });
  await db.connect();
  const schema = `patient_record_test_${process.pid}_${Date.now()}`;
  const account = { username: 'tester', password: 'long-test-password' };
  const server = createApp({ db, ...account }).listen(0, '127.0.0.1');
  await once(server, 'listening');
  try {
    await db.query(`CREATE SCHEMA ${schema}`);
    await db.query(`SET search_path TO ${schema}`);
    await migrate(db, await loadMigrations(pathToFileURL(path.join(__dirname, '../../../db/migrations/'))));
    const load = async (owner) => {
      const batch = await upload(db, owner, 'synthetic', `of ${owner}`, 246, buildFixture());
      await addJob(db, owner, 'import', { batch, parts: 1, count: 246 });
      await runOne(db);
      return batch;
    };
    const batch = await load('tester');
    const other = await load('someone');
    const base = `http://127.0.0.1:${server.address().port}`;
    const signIn = await fetch(`${base}/api/sign-in`, {
      method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(account),
    });
    const cookie = signIn.headers.get('set-cookie').split(';')[0];
    const get = (route) => fetch(base + route, { headers: { cookie } });
    const of = (id, patient, code) => `/api/batches/${id}/patients/${patient}/records`
      + `?system=${encodeURIComponent('http://snomed.info/sct')}&code=${code}`;

    const body = await (await get(of(batch, 'SYN-001', '72892002'))).json();
    assert.equal(body.total, body.records.length);
    assert.ok(body.total >= 2);
    assert.ok(body.records.every((r) => r.resourceType === 'Condition' && r.timeKind === 'onset'));
    assert.deepEqual(body.records.map((r) => r.start), body.records.map((r) => r.start).toSorted());
    for (const route of [of(batch, 'nobody', '72892002'), of(batch, 'SYN-001', 'none'),
      of(other, 'SYN-001', '72892002'), `/api/batches/${batch}/patients/SYN-001/records`]) {
      assert.equal((await get(route)).status, 404, route);
    }
    const { rows } = await db.query("SELECT count(*)::int AS n FROM vrp_audit_log WHERE detail->>'code' = '72892002'");
    assert.ok(rows[0].n >= 1);
  } finally {
    server.close();
    await db.query(`DROP SCHEMA IF EXISTS ${schema} CASCADE`);
    await db.end();
  }
});
