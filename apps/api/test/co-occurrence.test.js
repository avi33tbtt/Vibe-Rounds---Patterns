const { pathToFileURL } = require('node:url');
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { once } = require('node:events');
const pg = require('pg');
const { loadMigrations, migrate } = require('../../../db/migrate.js');
const { createApp } = require('../src/app.js');
const { runOne } = require('../src/runner.js');
const { readPeople } = require('../src/co-occurrence.js');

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
    await db.query("INSERT INTO concept (system, code, display) VALUES ('s', 'A', 'Alpha'), ('s', 'B', 'Beta'), ('s', 'L', 'Lab')");
    // 12 patients: A in the first 8, B in the first 6, an unnamed code in all.
    const entry = Array.from({ length: 12 }, (_, i) => [
      { resource: { resourceType: 'Patient', id: `p${i}` } },
      ...['2020-03-01', '2020-04-01'].slice(0, i < 6 ? 2 : 1).map((day) => ({ resource: {
        resourceType: 'Observation', id: `L${day}-${i}`, subject: { reference: `Patient/p${i}` },
        code: { coding: [{ system: 's', code: 'L' }] }, effectiveDateTime: day, valueQuantity: { value: 1, unit: 'mg' },
      } })),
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
      batch, element: { system: 's', code: 'A', meaning: 'Alpha' }, total: 12, selected: 8, compared: 2,
      period: { from: '2020', to: '2020' }, undated: 0,
      elements: [{ system: 's', code: 'B', patients: 6, both: 6, share: 0.75, baseRate: 0.5, meaning: 'Beta', undated: 0 },
        { system: 's', code: 'L', patients: 12, both: 8, share: 1, baseRate: 1, meaning: 'Lab', undated: 0 }],
    });
    // Asked shown (ND-57): the job keeps the masked result, and the shown one is read once.
    const openLinks = await (await call(path, { system: 's', code: 'A', reveal: true })).json();
    await runOne(db);
    const full = await (await call(`/api/batches/${batch}/population/shown/${openLinks.job}`)).json();
    assert.deepEqual([full.selected, full.total, full.elements.length], [8, 12, 2]);
    assert.equal((await call(`/api/batches/${batch}/population/shown/${openLinks.job}`)).status, 404);

    const openTimes = await (await call(`/api/batches/${batch}/timing`, { system: 's', code: 'A', reveal: true })).json();
    await runOne(db);
    const times = await (await call(`/api/batches/${batch}/population/shown/${openTimes.job}`)).json();
    assert.ok(times.rows.length && times.rows.every((r) => r.states && r.gaps.before));
    const { rows } = await db.query("SELECT count(*)::int AS n FROM vrp_audit_log WHERE detail->>'job' = $1", [job]);
    assert.ok(rows[0].n >= 1);

    // Undated records are counted apart; a count that would leave 1 to 4 dated patients is hidden.
    const undatedOfB = async (ids) => {
      await db.query("UPDATE element_record SET time_start = NULL WHERE code = 'B' AND patient_id = ANY($1)", [ids]);
      const again = await (await call(path, { system: 's', code: 'A' })).json();
      await runOne(db);
      return (await (await call(`/api/jobs/${again.job}`)).json()).result.elements.find((e) => e.code === 'B').undated;
    };
    assert.equal(await undatedOfB(['p0', 'p1']), '<5');
    assert.equal(await undatedOfB(['p2', 'p3', 'p4', 'p5']), 6);
    await db.query("UPDATE element_record SET time_start = '2020-02-01' WHERE code = 'B'");

    assert.equal((await call(`/api/batches/${batch}/timing`, { system: 's', code: 'unnamed' })).status, 404);
    const timed = await (await call(`/api/batches/${batch}/timing`, { system: 's', code: 'A' })).json();
    await runOne(db);
    const { rows: all, followUp, labs } = (await (await call(`/api/jobs/${timed.job}`)).json()).result;
    const timing = all.filter((r) => r.code === 'B');
    assert.equal(followUp.length, 1);
    assert.deepEqual(labs, [{ system: 's', code: 'L', unit: 'mg', fromKind: 'onset', patients: 6, meaning: 'Lab' }]);
    assert.deepEqual(timing, [{
      system: 's', code: 'B', fromKind: 'onset', toKind: 'onset', patients: 6, meaning: 'Beta',
      states: { before: 0, same: 0, after: 6, unknown: 0 },
      gaps: { before: { under30: 0, under365: 0, more: 0, unknown: 0 }, after: { under30: 0, under365: 6, more: 0, unknown: 0 } },
    }]);

    const compare = `/api/batches/${batch}/compare`;
    const a = { system: 's', code: 'A' };
    assert.equal((await call(compare, { ...a, other: a })).status, 404);
    // B and A: all 6 with B also have A, so that group is empty and no element rows are given.
    const compared = await (await call(compare, { ...a, other: { system: 's', code: 'B' } })).json();
    await runOne(db);
    const { result } = await (await call(`/api/jobs/${compared.job}`)).json();
    assert.deepEqual([result.sizes, result.both, result.elements], [['<5', '<5'], 6, []]);
    assert.deepEqual(result.groups.map((g) => g.meaning), ['Alpha', 'Beta']);
    const b = { system: 's', code: 'B' };
    assert.equal((await call(compare, { ...a, other: b, within: a })).status, 404);
    const linked = await (await call(compare, { ...a, other: b, within: { system: 's', code: 'L' } })).json();
    await runOne(db);
    assert.equal((await (await call(`/api/jobs/${linked.job}`)).json()).result.within.meaning, 'Lab');
    const openGroups = await (await call(compare, { ...a, other: b, reveal: true })).json();
    await runOne(db);
    assert.deepEqual((await (await call(`/api/jobs/${openGroups.job}`)).json()).result.sizes, ['<5', '<5']);
    const openCompared = await (await call(`/api/batches/${batch}/population/shown/${openGroups.job}`)).json();
    assert.deepEqual([openCompared.sizes, openCompared.both], [[2, 0], 6]);

    const lab = await (await call(`/api/batches/${batch}/lab-detail`, { system: 's', code: 'L' })).json();
    await runOne(db);
    const detail = (await (await call(`/api/jobs/${lab.job}`)).json()).result;
    assert.deepEqual([detail.units.map((u) => [u.unit, u.patients, u.records]), detail.sameName], [[['mg', 12, 18]], []]);

    // Asked shown (ND-57): the stored result carries no shown part, and it is read once.
    const labAsk = await (await call(`/api/batches/${batch}/lab-detail`, { system: 's', code: 'L', reveal: true })).json();
    await runOne(db);
    assert.deepEqual((await (await call(`/api/jobs/${labAsk.job}`)).json()).result, detail);
    const labFull = await (await call(`/api/batches/${batch}/population/shown/${labAsk.job}`)).json();
    assert.deepEqual(labFull.units.map((u) => [u.unit, u.patients, u.records, Array.isArray(u.flags)]), [['mg', 12, 18, true]]);
    assert.equal((await call(`/api/batches/${batch}/population/shown/${labAsk.job}`)).status, 404);

    const again = await (await call(`/api/batches/${batch}/recurrence`, { system: 's', code: 'L' })).json();
    await runOne(db);
    const recurred = (await (await call(`/api/jobs/${again.job}`)).json()).result;
    assert.deepEqual([recurred.total, recurred.states],
      [12, { within365: 6, later: 0, closeOnly: 0, oneDay: 6, unknown: 0 }]);
    const openAgain = await (await call(`/api/batches/${batch}/recurrence`, { system: 's', code: 'L', reveal: true })).json();
    await runOne(db);
    const againShown = await (await call(`/api/batches/${batch}/population/shown/${openAgain.job}`)).json();
    assert.deepEqual([againShown.total, againShown.states], [recurred.total, recurred.states]);

    const near = await (await call(`/api/batches/${batch}/communities`, { system: 's', code: 'A' })).json();
    await runOne(db);
    const grouped = (await (await call(`/api/jobs/${near.job}`)).json()).result;
    assert.deepEqual([grouped.available, grouped.pairs, grouped.groups],
      [1, 0, [[{ system: 's', code: 'B', bridge: false, meaning: 'Beta' }]]]);

    const boxes = `/api/batches/${batch}/lab-groups`;
    const lab3 = { system: 's', code: 'L' };
    assert.equal((await call(boxes, { ...lab3, first: lab3, second: lab3 })).status, 404);
    const boxed = await (await call(boxes, { ...lab3, first: { system: 's', code: 'A' }, second: { system: 's', code: 'B' } })).json();
    await runOne(db);
    // A without B is 2 patients, under 20, so the unit is only counted.
    const plotted = (await (await call(`/api/jobs/${boxed.job}`)).json()).result;
    assert.deepEqual([plotted.units, plotted.hidden], [[], 1]);

    const spread = await (await call(`/api/batches/${batch}/lab-spread`, { system: 's', code: 'L' })).json();
    await runOne(db);
    const bins = (await (await call(`/api/jobs/${spread.job}`)).json()).result;
    assert.deepEqual([bins.units, bins.hidden], [[], 1]);

    // Asked shown (ND-57): read once. A unit under 20 patients stays left out.
    const openAsk = await (await call(`/api/batches/${batch}/lab-spread`, { system: 's', code: 'L', reveal: true })).json();
    await runOne(db);
    const openBins = await (await call(`/api/batches/${batch}/population/shown/${openAsk.job}`)).json();
    assert.deepEqual([openBins.units, openBins.hidden], [[], 1]);
    assert.equal((await call(`/api/batches/${batch}/population/shown/${openAsk.job}`)).status, 404);

    const same = { system: 's', code: 'L' };
    assert.equal((await call(`/api/batches/${batch}/lab-scatter`, { first: same, second: same })).status, 404);

    const survival = `/api/batches/${batch}/survival`;
    assert.equal((await call(survival, { system: 's', code: 'A', other: { system: 's', code: 'A' } })).status, 404);
    const followed = await (await call(survival, { system: 's', code: 'A', other: { system: 's', code: 'B' } })).json();
    await runOne(db);
    // 8 patients have A, under 20, so no curve.
    assert.deepEqual((await (await call(`/api/jobs/${followed.job}`)).json()).result.curves,
      [{ timeKind: 'onset', patients: null, excluded: null, points: [] }]);

    const strata = await (await call(`/api/batches/${batch}/strata`,
      { system: 's', code: 'A', other: { system: 's', code: 'B' } })).json();
    await runOne(db);
    // 12 patients, under 20 per side, so every row is hidden. No sex or birth date was given.
    const { rows: layers } = (await (await call(`/api/jobs/${strata.job}`)).json()).result;
    assert.ok(layers.every((r) => r.result === null && r.unusual === false));
    assert.deepEqual(layers.filter((r) => r.dimension !== 'records').map((r) => [r.dimension, r.name]),
      [['all', 'Everyone'], ['sex', 'other or unknown'], ['age', 'unknown']]);
    assert.ok(layers.some((r) => r.dimension === 'records'));

    const people = await readPeople(db, batch, ['p0']);
    const { records, ...person } = people.get('p0');
    assert.deepEqual(person, { patient_id: 'p0', sex: 'unknown', birth: null });
    assert.ok(records > 0);

    assert.equal((await call(`/api/batches/${batch}/patients/nobody/similar`, {})).status, 404);
    const alike = await (await call(`/api/batches/${batch}/patients/p0/similar`, {})).json();
    await runOne(db);
    const { result: like } = await (await call(`/api/jobs/${alike.job}`)).json();
    // p0 has A, B and L; p1 to p5 have the same.
    assert.deepEqual([like.elements, like.compared, like.similar[0].patient, like.similar[0].overlap, like.similar[0].shared],
      [3, 11, 'p1', 1, ['Alpha', 'Beta', 'Lab']]);

    const checked = await (await call(`/api/batches/${batch}/link-checks`,
      { system: 's', code: 'A', other: { system: 's', code: 'B' } })).json();
    await runOne(db);
    const { result: checks } = await (await call(`/api/jobs/${checked.job}`)).json();
    // 12 patients, 6 with A and B, none undated; their days differ and there are no encounters.
    assert.deepEqual([checks.both, checks.undated, checks.together],
      [{ n: 6, of: 12 }, { n: 0, of: 6 }, { n: 0, of: 6 }]);

    const stable = await (await call(`/api/batches/${batch}/stability`,
      { system: 's', code: 'A', other: { system: 's', code: 'B' } })).json();
    await runOne(db);
    // 12 patients, under 40 per side.
    assert.equal((await (await call(`/api/jobs/${stable.job}`)).json()).result.result, null);

    const openCurve = await (await call(`/api/batches/${batch}/survival`,
      { system: 's', code: 'A', other: { system: 's', code: 'B' }, reveal: true })).json();
    await runOne(db);
    assert.equal((await (await call(`/api/batches/${batch}/population/shown/${openCurve.job}`)).json()).open, true);

    const openStrata = await (await call(`/api/batches/${batch}/strata`,
      { system: 's', code: 'A', other: { system: 's', code: 'B' }, reveal: true })).json();
    await runOne(db);
    assert.equal((await (await call(`/api/batches/${batch}/population/shown/${openStrata.job}`)).json()).open, true);

    const openStable = await (await call(`/api/batches/${batch}/stability`,
      { system: 's', code: 'A', other: { system: 's', code: 'B' }, reveal: true })).json();
    await runOne(db);
    assert.equal((await (await call(`/api/batches/${batch}/population/shown/${openStable.job}`)).json()).open, true);

    const openCheck = await (await call(`/api/batches/${batch}/link-checks`,
      { system: 's', code: 'A', other: { system: 's', code: 'B' }, reveal: true })).json();
    await runOne(db);
    assert.equal((await (await call(`/api/batches/${batch}/population/shown/${openCheck.job}`)).json()).open, true);

    const order = `/api/batches/${batch}/sequences`;
    assert.equal((await call(order, { system: 's', code: 'A', others: [] })).status, 404);
    const asked = await (await call(order, { system: 's', code: 'A', others: [{ system: 's', code: 'B' }] })).json();
    await runOne(db);
    const found = (await (await call(`/api/jobs/${asked.job}`)).json()).result;
    assert.deepEqual([found.any, found.elements.length, found.unordered], [8, 2, 0]);
    const bee = { system: 's', code: 'B' };
    const ay = { system: 's', code: 'A' };
    assert.equal((await call(order, { ...ay, others: [bee], split: a })).status, 404);
    const split = await (await call(order, { ...ay, others: [bee], split: { system: 's', code: 'L' } })).json();
    await runOne(db);
    const parts = (await (await call(`/api/jobs/${split.job}`)).json()).result;
    assert.deepEqual([parts.split.meaning, parts.groups.map((g) => g.any)], ['Lab', [8, '<5']]);
    const openOrder = await (await call(order, { ...ay, others: [bee], split: { system: 's', code: 'L' }, reveal: true })).json();
    await runOne(db);
    const openParts = await (await call(`/api/batches/${batch}/population/shown/${openOrder.job}`)).json();
    assert.deepEqual([openParts.groups[0].any, openParts.groups.map((g) => g.open)], [8, [true, true]]);
    assert.equal(typeof openParts.groups[1].any, 'number');
  } finally {
    server.close();
    await db.query(`DROP SCHEMA IF EXISTS ${schema} CASCADE`);
    await db.end();
  }
});
