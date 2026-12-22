const { pathToFileURL } = require('node:url');
const { test } = require('node:test');
const assert = require('node:assert/strict');
const express = require('express');
const pg = require('pg');
const { loadMigrations, migrate } = require('../../../db/migrate.js');
const { getJob } = require('../src/jobs.js');
const { runOne } = require('../src/runner.js');
const { viewRouter } = require('../src/view-routes.js');

const url = process.env.TEST_DATABASE_URL;
const skip = !url && !process.env.CI ? 'set TEST_DATABASE_URL to a throwaway database' : false;

test('similar group over two chunks: who and why, group beside batch, small group hidden, owner only', { skip }, async () => {
  assert.ok(url, 'TEST_DATABASE_URL is not set');
  const db = new pg.Client({ connectionString: url });
  await db.connect();
  const schema = `similar_group_${process.pid}_${Date.now()}`;
  let server;
  try {
    await db.query(`CREATE SCHEMA ${schema}`);
    await db.query(`SET search_path TO ${schema}`);
    await migrate(db, await loadMigrations(pathToFileURL(`${__dirname}/`.concat('../../../db/migrations/'))));
    const { rows: [{ id: batch }] } = await db.query(
      `INSERT INTO batch (name, suffix, owner, data_kind, resource_count, state)
       VALUES ('h', 'h', 'ann', 'synthetic', 1, 'complete') RETURNING id`);
    // 60 patients. a: the first 30. b: the first 20. r: the last 3. Everyone has a number, n.
    const records = Array.from({ length: 60 }, (_, i) => `p${String(i).padStart(2, '0')}`).flatMap((id, i) => [
      { id, type: 'Observation', code: 'n', content: { valueQuantity: { value: 1 } } },
      ...(i < 30 ? [{ id, type: 'Condition', code: 'a' }] : []),
      ...(i < 20 ? [{ id, type: 'Condition', code: 'b' }] : []),
      ...(i >= 57 ? [{ id, type: 'Condition', code: 'r' }] : []),
    ]);
    await db.query(
      `INSERT INTO element_record (batch_id, resource_type, resource_id, patient_id, system, code, time_kind, time_start, content)
       SELECT $1, x.type, x.id || x.code, x.id, 's', x.code, 'onset', '2020-06-01', x.content
       FROM jsonb_to_recordset($2::jsonb) AS x(id text, type text, code text, content jsonb)`, [batch, JSON.stringify(records)]);

    let user = 'ann';
    const app = express();
    app.use((_req, res, next) => { res.locals.user = user; next(); });
    app.use(viewRouter(db));
    server = app.listen(0);
    const post = (body) => fetch(`http://localhost:${server.address().port}/api/batches/${batch}/similar-group`, {
      method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body),
    });
    const run = async (body) => {
      const made = await post(body);
      assert.equal(made.status, 202);
      const { job } = await made.json();
      await runOne(db);
      return getJob(db, job, 'ann');
    };
    const has = (code) => ({ lens: 'diagnosis', system: 's', code });

    const { result, total } = await run({ mode: 'all', features: [has('a')] });
    assert.equal(total, 2);
    assert.deepEqual([result.patients, result.batchPatients, result.list.length], [30, 60, 30]);
    assert.deepEqual(result.list[0], { id: 'p00', matched: [0] });
    assert.deepEqual(result.comorbidities.map((c) => [c.code, c.patients, c.batchPatients]), [['b', 20, 20]]);

    assert.deepEqual([result.heatmap.elements.map((e) => e.code), result.heatmap.patients[0]], [['b'], { id: 'p00', has: [0] }]);

    // A profile keeps its own elements in the variation and says how much each patient overlaps.
    const elements = ['a', 'b'].map((code) => ({ system: 's', code }));
    const profile = (await run({ mode: 'all', features: [{ lens: 'profile', elements, overlap: 0.5 }] })).result;
    assert.deepEqual([profile.patients, profile.list[0].overlap, profile.list[29].overlap], [30, 1, 0.5]);
    assert.deepEqual(profile.comorbidities.map((c) => c.code), ['a', 'b']);

    const small = (await run({ mode: 'all', features: [has('r')] })).result;
    assert.equal(small.patients, '<5');
    assert.equal(small.list, undefined);
    assert.equal(small.comorbidities, undefined);

    assert.equal((await post({ mode: 'all', features: [] })).status, 400);
    assert.equal((await post({ mode: 'all', features: [{ lens: 'diagnosis' }] })).status, 400);
    const lab = { lens: 'labFlag', system: 's', code: 'n', pick: 'latest', is: 'high' };
    assert.equal((await post({ mode: 'all', features: [{ ...lab, is: 'odd' }] })).status, 400);

    // A lab lens finds the 10 whose latest n is high, and the labs tab says what the group's results look like.
    await db.query(
      `UPDATE element_record SET content = '{"valueQuantity":{"value":9,"unit":"mg"}}',
         flag = '{"interpretation":[{"coding":[{"code":"H"}]}]}' WHERE code = 'n' AND patient_id < 'p10'`);
    const high = (await run({ mode: 'all', features: [lab] })).result;
    assert.equal(high.patients, 10);
    assert.deepEqual(high.list[0].used[0].map((r) => [r.value, r.unit, r.time]), [[9, 'mg', '2020-06-01']]);
    assert.deepEqual(high.labs, [{
      system: 's', code: 'n', meaning: null, patients: 10, matchedOn: true, units: [], hiddenUnits: 1,
      range: { judged: 10, above: { patients: 10, share: 1 }, below: { patients: 0, share: 0 } },
    }]);
    // Everyone: a spread for the unit with 20 or more, and none for the one with fewer.
    const [all] = (await run({ mode: 'all', features: [{ ...has('r'), exclude: true }] })).result.labs;
    assert.deepEqual([all.patients, all.matchedOn, all.units, all.hiddenUnits],
      [57, false, [{ unit: null, patients: 47, low: 1, median: 1, high: 1 }], 1]);
    // Treatment, order and age at first record are served, and the group says what was given.
    await db.query(
      `INSERT INTO element_record (batch_id, resource_type, resource_id, patient_id, system, code, time_kind, time_start, content)
       SELECT $1, 'MedicationRequest', 'm' || n, 'p' || lpad(n::text, 2, '0'), 's', 'm', 'recorded', '2021-01-01', '{}'
       FROM generate_series(0, 9) AS n`, [batch]);
    const treated = (await run({ mode: 'all', features: [{ lens: 'treatment', system: 's', code: 'm' }] })).result;
    assert.equal(treated.patients, 10);
    assert.deepEqual(treated.treatments.given.map((t) => [t.code, t.patients, t.batchPatients]), [['m', 10, 10]]);
    assert.deepEqual(treated.treatments.order.paths.map((t) => [t.first[0].code, t.next, t.patients]), [['m', null, 10]]);
    const after = { lens: 'sequence', elements: ['a', 'm'].map((code) => ({ system: 's', code })) };
    assert.equal((await run({ mode: 'all', features: [after] })).result.patients, 10);
    // No Patient resources here, so no age is made up.
    const aged = { lens: 'ageAtFirst', system: 's', code: 'a', min: 0, max: 120 };
    assert.equal((await run({ mode: 'all', features: [aged] })).result.patients, '<5');
    // A split sets the sides beside each other.
    const split = { by: 'element', system: 's', code: 'b' };
    const sided = (await run({ mode: 'all', features: [has('a')], split })).result.split;
    assert.deepEqual(sided.sides.map((s) => s.patients), [20, 10]);
    assert.deepEqual(sided.rows.find((r) => r.code === 'm').cells.map((c) => c.patients), [10, 0]);
    assert.equal((await post({ mode: 'all', features: [has('a')], split: { by: 'x' } })).status, 400);
    // A saved view keeps the conditions only, apart from other saved investigations.
    const views = (path = 'similar-views', body) => fetch(`http://localhost:${server.address().port}/api/batches/${batch}/${path}`,
      body && { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });
    const kept = { mode: 'all', features: [{ ...has('a'), patient: 'p00' }] };
    assert.equal((await views('similar-views', { name: ' A ', request: kept })).status, 201);
    assert.equal((await views('similar-views', { name: 'B', request: { mode: 'all', features: [] } })).status, 400);
    const [saved] = (await (await views()).json()).views;
    assert.deepEqual([saved.name, saved.request], ['A', { mode: 'all', features: [has('a')] }]);
    assert.deepEqual((await (await views('investigations')).json()).investigations, []);
    user = 'bob';
    assert.equal((await post({ mode: 'all', features: [has('a')] })).status, 404);
  } finally {
    server?.close();
    await db.query(`DROP SCHEMA IF EXISTS ${schema} CASCADE`);
    await db.end();
  }
});
