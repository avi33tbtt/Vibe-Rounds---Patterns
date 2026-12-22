const { pathToFileURL } = require('node:url');
const { test } = require('node:test');
const assert = require('node:assert/strict');
const express = require('express');
const pg = require('pg');
const { loadMigrations, migrate } = require('../../../db/migrate.js');
const { runOne } = require('../src/runner.js');
const { getJob } = require('../src/jobs.js');
const { viewRouter } = require('../src/view-routes.js');
const { BUILT_IN } = require('../../../packages/core/research/builtins.js');

const url = process.env.TEST_DATABASE_URL;
const skip = !url && !process.env.CI ? 'set TEST_DATABASE_URL to a throwaway database' : false;

test('pathway template: order of tests and treatments in a run and report (row P18.8)', { skip }, async () => {
  const db = new pg.Client({ connectionString: url });
  await db.connect();
  const schema = `pathrun_${process.pid}_${Date.now()}`;
  let server;
  try {
    await db.query(`CREATE SCHEMA ${schema}`);
    await db.query(`SET search_path TO ${schema}`);
    await migrate(db, await loadMigrations(pathToFileURL(`${__dirname}/`.concat('../../../db/migrations/'))));
    const { rows: [{ id: batch }] } = await db.query(
      `INSERT INTO batch (name, suffix, owner, data_kind, resource_count, state)
       VALUES ('w', 'w', 'ann', 'synthetic', 1, 'complete') RETURNING id`);
    const ids = Array.from({ length: 30 }, (_, i) => `p${String(i).padStart(2, '0')}`);
    const add = (type, code, day) => db.query(
      `INSERT INTO element_record (batch_id, resource_type, resource_id, patient_id, system, code, time_kind, time_start, content)
       SELECT $1, $2, $3 || id, id, 's', $3, 'effective', $4, '{"valueQuantity":{"value":1}}' FROM unnest($5::text[]) AS id`,
      [batch, type, code, day, ids]);
    await add('Condition', 'c', '2020-01-01');
    await add('Observation', 't1', '2020-02-01');
    await add('Observation', 't2', '2020-03-01');
    const app = express();
    app.use((_req, res, next) => { res.locals.user = 'ann'; next(); });
    app.use(viewRouter(db));
    server = app.listen(0);
    const root = `http://localhost:${server.address().port}/api/batches/${batch}/research`;
    const template = BUILT_IN.find((t) => t.id === 'diagnostic-care-pathway');
    const made = await fetch(`${root}/run`, { method: 'POST', headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ template, elements: { condition: { system: 's', code: 'c' } } }) });
    assert.equal(made.status, 202);
    const { job } = await made.json();
    await runOne(db);
    const [step] = (await getJob(db, job, 'ann')).result.steps;
    assert.equal(step.result.investigations.transitions[0].patients, 30);
    assert.equal(step.result.treatments.patients, '<5');
    const { runs: [stored] } = await (await fetch(`${root}/runs`)).json();
    const report = await (await fetch(`${root}/runs/${stored.id}/report`)).text();
    assert.match(report, /\| t1 \(effective\) then t2 \(effective\) \| 30 \|/);
    assert.match(report, /not the reason for a decision/);
    assert.doesNotMatch(report, /p0\d/);
  } finally {
    server?.close();
    await db.query(`DROP SCHEMA IF EXISTS ${schema} CASCADE`);
    await db.end();
  }
});
