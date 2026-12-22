const { pathToFileURL } = require('node:url');
const { test } = require('node:test');
const assert = require('node:assert/strict');
const express = require('express');
const pg = require('pg');
const { loadMigrations, migrate } = require('../../../db/migrate.js');
const { runOne } = require('../src/runner.js');
const { getJob } = require('../src/jobs.js');
const { viewRouter } = require('../src/view-routes.js');

const url = process.env.TEST_DATABASE_URL;
const skip = !url && !process.env.CI ? 'set TEST_DATABASE_URL to a throwaway database' : false;

test('care path: order of tests and treatments, unknown days apart, small rows left out', { skip }, async () => {
  const db = new pg.Client({ connectionString: url });
  await db.connect();
  const schema = `carepath_${process.pid}_${Date.now()}`;
  let server;
  try {
    await db.query(`CREATE SCHEMA ${schema}`);
    await db.query(`SET search_path TO ${schema}`);
    await migrate(db, await loadMigrations(pathToFileURL(`${__dirname}/`.concat('../../../db/migrations/'))));
    const { rows: [{ id: batch }] } = await db.query(
      `INSERT INTO batch (name, suffix, owner, data_kind, resource_count, state)
       VALUES ('c', 'c', 'ann', 'synthetic', 1, 'complete') RETURNING id`);
    const ids = Array.from({ length: 40 }, (_, i) => `p${String(i).padStart(2, '0')}`);
    const add = (type, code, day, some) => db.query(
      `INSERT INTO element_record (batch_id, resource_type, resource_id, patient_id, system, code, time_kind, time_start, content)
       SELECT $1, $2, $3 || coalesce($4, 'none') || id, id, 's', $3, 'effective', $4, '{"valueQuantity":{"value":1}}' FROM unnest($5::text[]) AS id`,
      [batch, type, code, day, some]);
    // 30 have test t1 then t2; 6 others have only t3.
    await add('Observation', 't1', '2020-01-01', ids.slice(0, 30));
    await add('Observation', 't2', '2020-02-01', ids.slice(0, 30));
    await add('Observation', 't3', '2020-03-01', ids.slice(30, 36));
    await add('MedicationRequest', 'm1', '2020-01-01', ids.slice(0, 10));
    await add('MedicationRequest', 'm2', '2020-05-01', ids.slice(0, 10));
    await add('MedicationRequest', 'm1', null, ids.slice(10, 16));
    const app = express();
    app.use((_req, res, next) => { res.locals.user = 'ann'; next(); });
    app.use(viewRouter(db));
    server = app.listen(0);
    const made = await fetch(`http://localhost:${server.address().port}/api/batches/${batch}/care-path`, { method: 'POST' });
    assert.equal(made.status, 202);
    const { job } = await made.json();
    await runOne(db);
    const { investigations, treatments } = (await getJob(db, job, 'ann')).result;
    const short = (rows) => rows.map((r) => [r.steps.map((s) => s.code).join('>'), r.patients]);
    assert.equal(investigations.patients, 36);
    assert.deepEqual(short(investigations.first), [['t1', 30], ['t3', 6]]);
    assert.deepEqual(short(investigations.transitions), [['t1>t2', 30]]);
    assert.equal(investigations.transitions[0].steps[0].kind, 'effective');
    assert.deepEqual(treatments.order, [{ name: 'ordered', patients: 10 }, { name: 'unknown', patients: 6 }]);
    assert.deepEqual(short(treatments.transitions), [['m1>m2', 10]]);
  } finally {
    server?.close();
    await db.query(`DROP SCHEMA IF EXISTS ${schema} CASCADE`);
    await db.end();
  }
});
