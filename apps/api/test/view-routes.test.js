const { pathToFileURL } = require('node:url');
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { once } = require('node:events');
const path = require('node:path');
const pg = require('pg');
const { loadMigrations, migrate } = require('../../../db/migrate.js');
const { buildFixture } = require('../../../packages/core/fixture/syn001.js');
const { createApp } = require('../src/app.js');
const { addBatch } = require('../src/batches.js');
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
    const batch = await addBatch(db, 'tester', 'synthetic', 'demo', 246, buildFixture());
    await addJob(db, 'tester', 'import', { batch, count: 246 });
    await runOne(db);
    const other = await addBatch(db, 'someone', 'synthetic', 'theirs', 246, buildFixture());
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
    assert.equal((await get(`/api/batches/${batch}/patients/nobody`)).status, 404);

    // Conditions and treatments by class (R1).
    const route = `/api/batches/${batch}/patients/SYN-001/conditions-treatments`;
    const view = await json(route);
    const codes = (groups) => groups.map((g) => [g.class, g.elements.map((e) => e.code)]);
    assert.deepEqual(codes(view.conditions),
      [['clinical condition', ['271737000', '59621000']], ['pregnancy', ['72892002']]]);
    assert.deepEqual(view.treatments.flatMap((g) => g.elements.map((e) => e.code)).sort(),
      ['310798', '314076', '76601001']);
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

    // Timeline (R3): two pregnancies are two bars; repeated one-offs are ticks.
    const { lanes } = await json(`/api/batches/${batch}/patients/SYN-001/timeline`);
    const laneOf = (code) => lanes.find((l) => l.code === code);
    assert.equal(laneOf('72892002').bars.length, 2);
    assert.deepEqual([laneOf('76601001').bars.length, laneOf('76601001').ticks.length], [0, 4]);

    // Events (R8): five procedures at one time are one node; a zero-length prescription is one event.
    const { nodes } = await json(`/api/batches/${batch}/patients/SYN-001/events`);
    assert.equal(nodes.find((n) => n.time === '2023-03-20T09:00:00Z').count, 5);
    assert.deepEqual(nodes.find((n) => n.time === '2021-03-17').events.map((e) => e.what), ['recorded']);

    const { rows } = await db.query(
      "SELECT count(*)::int AS n FROM vrp_audit_log WHERE detail->>'batch' = $1", [batch]);
    assert.ok(rows[0].n >= 2);
  } finally {
    server.close();
    await db.query(`DROP SCHEMA IF EXISTS ${schema} CASCADE`);
    await db.end();
  }
});
