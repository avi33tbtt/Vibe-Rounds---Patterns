const { pathToFileURL } = require('node:url');
const { test } = require('node:test');
const assert = require('node:assert/strict');
const express = require('express');
const pg = require('pg');
const { loadMigrations, migrate } = require('../../../db/migrate.js');
const { getJob } = require('../src/jobs.js');
const { runOne } = require('../src/runner.js');
const { storeResources } = require('../src/batches.js');
const { viewRouter } = require('../src/view-routes.js');
const { goesWith } = require('../../../packages/core/population/goes-with.js');
const { startValues, addValues, finishValues } = require('../../../packages/core/population/values.js');

const url = process.env.TEST_DATABASE_URL;
const skip = !url && !process.env.CI ? 'set TEST_DATABASE_URL to a throwaway database' : false;

test('goes with: an element is listed only when no cell of the two-by-two is under 5 (ND-2)', () => {
  const row = (code, patients, both) => ({ system: 's', code, patients, both });
  // 100 patients, 40 with the chosen element.
  const made = goesWith(100, 40, [
    row('kept', 30, 20), row('few-both', 30, 3), row('chosen-alone', 45, 38), row('other-alone', 22, 20), row('none', 20, 0),
  ]);
  assert.deepEqual(made, [{ system: 's', code: 'kept', patients: 20, share: 0.5, baseRate: 0.3 }]);
  assert.deepEqual(goesWith(40, 40, [row('all', 40, 40)]).map((r) => r.patients), [40]);
});

test('values: units apart, spread only for 20 or more, range shares from the source flag (ND-2, ND-6)', () => {
  const flagged = (flag) => ({ interpretation: [{ coding: [{ code: flag }] }] });
  // 30 patients in mg: values 1 to 30, the first 8 high and 2 low. 3 more in another unit, with no flag.
  const people = new Map(Array.from({ length: 33 }, (_, i) => [`p${i}`, [i < 30
    ? { value: i + 1, unit: 'mg', flag: flagged(i < 8 ? 'H' : i < 10 ? 'L' : 'N') }
    : { value: 100, unit: 'g', flag: null }]]));
  const made = finishValues(addValues(startValues(), people), 40);
  assert.deepEqual(made.units, [{ unit: 'mg', patients: 30, low: 5, median: 15, high: 26 }]);
  assert.equal(made.hiddenUnits, 1);
  assert.deepEqual(made.range, {
    judged: 30, above: { patients: 8, share: 8 / 30 }, below: { patients: null, share: null },
  });
  assert.equal(finishValues(addValues(startValues(), people), 32).range, null); // 2 not judged
});

test('element detail: patients, age, sex, goes with and years over two chunks', { skip }, async () => {
  assert.ok(url, 'TEST_DATABASE_URL is not set');
  const db = new pg.Client({ connectionString: url });
  await db.connect();
  const schema = `population_element_${process.pid}_${Date.now()}`;
  let server;
  try {
    await db.query(`CREATE SCHEMA ${schema}`);
    await db.query(`SET search_path TO ${schema}`);
    await migrate(db, await loadMigrations(pathToFileURL(`${__dirname}/`.concat('../../../db/migrations/'))));
    const { rows: [{ id: batch }] } = await db.query(
      `INSERT INTO batch (name, suffix, owner, data_kind, resource_count, state)
       VALUES ('h', 'h', 'ann', 'synthetic', 1, 'complete') RETURNING id`);
    // 60 patients. c: the first 40, in 2020, and again in 2021 for 10 of them. d: the first 20 of those.
    const ids = Array.from({ length: 60 }, (_, i) => `p${String(i).padStart(2, '0')}`);
    const records = ids.flatMap((id, i) => [
      { id, rid: 'n', type: 'Observation', code: 'n', time: '2019-01-01', content: { valueQuantity: { value: 1 } } },
      ...(i < 40 ? [{ id, rid: 'c', type: 'Condition', code: 'c', time: '2020-06-01' }] : []),
      ...(i < 10 ? [{ id, rid: 'c2', type: 'Condition', code: 'c', time: '2021-06-01' }] : []),
      ...(i < 20 ? [{ id, rid: 'd', type: 'Condition', code: 'd', time: '2020-06-01' }] : []),
      ...(i < 25 ? [{ id, rid: 't', type: 'MedicationRequest', code: 't', time: '2020-07-01' }] : []),
    ]);
    await db.query(
      `INSERT INTO element_record (batch_id, resource_type, resource_id, patient_id, system, code, time_kind, time_start, content)
       SELECT $1, x.type, x.id || x.rid, x.id, 's', x.code, 'onset', x.time, x.content
       FROM jsonb_to_recordset($2::jsonb) AS x(id text, rid text, type text, code text, time text, content jsonb)`,
      [batch, JSON.stringify(records)]);
    await storeResources(db, { name: 'h', suffix: 'h' }, ids.map((id, i) => (
      { resourceType: 'Patient', id, gender: i < 30 ? 'female' : 'male', birthDate: '1950-01-01' })));

    const app = express();
    app.use((_req, res, next) => { res.locals.user = 'ann'; next(); });
    app.use(viewRouter(db));
    server = app.listen(0);
    const post = (body) => fetch(`http://localhost:${server.address().port}/api/batches/${batch}/population/element`, {
      method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body),
    });
    assert.equal((await post({ system: 's' })).status, 400);
    assert.equal((await post({ system: 's', code: 'none' })).status, 404);
    const made = await post({ system: 's', code: 'c' });
    assert.equal(made.status, 202);
    const { job } = await made.json();
    await runOne(db);
    const { result, total } = await getJob(db, job, 'ann');
    assert.equal(total, 2);
    assert.equal(result.patients, 40);
    assert.deepEqual(result.sex, [{ name: 'female', patients: 30 }, { name: 'male', patients: 10 }]);
    assert.deepEqual(result.age, [{ name: '65 and over', patients: 40 }]);
    assert.deepEqual(result.goesWith.map((e) => [e.code, e.patients, e.share, e.baseRate]), [['d', 20, 0.5, 1 / 3]]);
    assert.deepEqual(result.years, [{ name: '2020', patients: 40 }, { name: '2021', patients: 10 }]);
    assert.deepEqual(result.values, { units: [], hiddenUnits: 0, range: null });
    assert.deepEqual(result.treatments.map((t) => [t.code, t.patients]), [['t', 25]]);
    // The numeric element gives a spread.
    const { job: numeric } = await (await post({ system: 's', code: 'n' })).json();
    await runOne(db);
    const made2 = await getJob(db, numeric, 'ann');
    assert.deepEqual(made2.result.values.units, [{ unit: null, patients: 60, low: 1, median: 1, high: 1 }]);
  } finally {
    server?.close();
    await db.query(`DROP SCHEMA IF EXISTS ${schema} CASCADE`);
    await db.end();
  }
});
