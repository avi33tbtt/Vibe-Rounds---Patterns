const { pathToFileURL } = require('node:url');
const { test } = require('node:test');
const assert = require('node:assert/strict');
const pg = require('pg');
const express = require('express');
const { loadMigrations, migrate } = require('../../../db/migrate.js');
const { getJob } = require('../src/jobs.js');
const { runOne } = require('../src/runner.js');
const { storeResources } = require('../src/batches.js');
const { coverageOf } = require('../src/population-coverage.js');
const { splitOf } = require('../src/population-overview.js');
const { viewRouter } = require('../src/view-routes.js');

const url = process.env.TEST_DATABASE_URL;
const skip = !url && !process.env.CI ? 'set TEST_DATABASE_URL to a throwaway database' : false;

test('overview split: a small count cannot be worked out from the rest (ND-2)', () => {
  assert.deepEqual(splitOf({ female: 30, male: 20, other: 2, unknown: 0 }).map((r) => r.patients), [30, null, null]);
  assert.deepEqual(splitOf({ female: 30, male: 20 }).map((r) => r.patients), [30, 20]);
});

test('overview: totals, dates, records per patient, age and sex over two chunks', { skip }, async () => {
  assert.ok(url, 'TEST_DATABASE_URL is not set');
  const db = new pg.Client({ connectionString: url });
  await db.connect();
  const schema = `overview_${process.pid}_${Date.now()}`;
  let server;
  try {
    await db.query(`CREATE SCHEMA ${schema}`);
    await db.query(`SET search_path TO ${schema}`);
    await migrate(db, await loadMigrations(pathToFileURL(`${__dirname}/`.concat('../../../db/migrations/'))));
    const { rows: [{ id: batch }] } = await db.query(
      `INSERT INTO batch (name, suffix, owner, data_kind, resource_count, state)
       VALUES ('o', 'o', 'ann', 'synthetic', 1, 'complete') RETURNING id`);
    // 60 patients born 1940 to 1999, each with one record in 2020.
    const ids = Array.from({ length: 60 }, (_, i) => `p${String(i).padStart(2, '0')}`);
    await db.query(
      `INSERT INTO element_record (batch_id, resource_type, resource_id, patient_id, system, code, time_kind, time_start)
       SELECT $1, 'Condition', id, id, 's', '1', 'onset', '2020-06-01' FROM unnest($2::text[]) AS id`, [batch, ids]);
    await storeResources(db, { name: 'o', suffix: 'o' }, ids.map((id, i) => (
      { resourceType: 'Patient', id, gender: i < 40 ? 'female' : 'male', birthDate: `${1940 + i}-01-01` })));

    // Through the route, so the job is started for the batch in the address.
    const app = express();
    app.use((_req, res, next) => { res.locals.user = 'ann'; next(); });
    app.use(viewRouter(db));
    server = app.listen(0);
    const made = await fetch(`http://localhost:${server.address().port}/api/batches/${batch}/population/overview`, { method: 'POST' });
    assert.equal(made.status, 202);
    const { job: id } = await made.json();
    await runOne(db);
    const { result, total } = await getJob(db, id, 'ann');
    assert.equal(total, 2);
    assert.deepEqual([result.patients, result.records, result.first, result.last], [60, 60, '2020-06-01', '2020-06-01']);
    assert.deepEqual(result.sex, [{ name: 'female', patients: 40 }, { name: 'male', patients: 20 }]);
    assert.deepEqual(result.age.range, [25, 76]); // ages run 21 to 80
    assert.equal(result.age.average, 50.5);
    // Row P15.1: age by sex adds up, and everyone's first record of condition 1 has a band.
    const known = (bands) => bands.reduce((n, b) => n + b.patients, 0);
    assert.deepEqual(result.byAge.sexes.map((s) => [s.sex, known(s.bands)]), [['female', 40], ['male', 10]]); // one man aged 40 is hidden, and a second band with him
    const [condition] = result.byAge.conditions;
    assert.equal(condition.patients, 60);
    assert.ok(condition.bands.every((b) => b.patients === null || b.patients >= 5));
    // Row P15.2: with one condition each, everyone has 1 and there is no combination.
    const burden = await (await fetch(`http://localhost:${server.address().port}/api/batches/${batch}/population/burden`,
      { method: 'POST' })).json();
    await runOne(db);
    const made2 = (await getJob(db, burden.job, 'ann')).result;
    assert.deepEqual([made2.perPatient, made2.combinations], [[{ name: '1', patients: 60 }], []]);
    // Row P15.4: a lab of 10 patients, flagged high by the file.
    await db.query(
      `INSERT INTO element_record (batch_id, resource_type, resource_id, patient_id, system, code, time_kind, time_start,
         content, flag)
       SELECT $1, 'Observation', 'l' || id, id, 's', 'lab', 'effective', '2020-06-01',
         '{"valueQuantity":{"value":7,"unit":"u"}}', '{"interpretation":[{"coding":[{"code":"H"}]}]}'
       FROM unnest($2::text[]) AS id`, [batch, ids.slice(0, 10)]);
    const labs = await (await fetch(`http://localhost:${server.address().port}/api/batches/${batch}/population/labs`,
      { method: 'POST' })).json();
    await runOne(db);
    const [lab] = (await getJob(db, labs.job, 'ann')).result.tests;
    assert.deepEqual([lab.code, lab.unit, lab.patients, lab.range.above.patients], ['lab', 'u', 10, 10]);
    // Row P15.6: 6 more patients with no record; 50 of the 60 have no lab.
    await storeResources(db, { name: 'o', suffix: 'o' }, Array.from({ length: 6 }, (_, i) => (
      { resourceType: 'Patient', id: `empty${i}`, gender: 'female' })));
    const cover = await (await fetch(`http://localhost:${server.address().port}/api/batches/${batch}/population/coverage`,
      { method: 'POST' })).json();
    await runOne(db);
    const coverage = (await getJob(db, cover.job, 'ann')).result;
    assert.deepEqual([coverage.patients, coverage.gaps.map((g) => g.patients)], [66, [6, 6, 56, 6]]);
    // 1 to 4 with no record at all are left out of the total, not given away by it (ND-2).
    const few = coverageOf({ all: 62, none: 2, diagnoses: 2, labs: 52, dates: 2 });
    assert.deepEqual([few.patients, few.gaps.map((g) => g.patients)], [60, [null, 0, 50, 0]]);
  } finally {
    server?.close();
    await db.query(`DROP SCHEMA IF EXISTS ${schema} CASCADE`);
    await db.end();
  }
});
