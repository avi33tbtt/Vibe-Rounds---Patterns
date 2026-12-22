const { pathToFileURL } = require('node:url');
const { test } = require('node:test');
const assert = require('node:assert/strict');
const express = require('express');
const pg = require('pg');
const { loadMigrations, migrate } = require('../../../db/migrate.js');
const { storeResources } = require('../src/batches.js');
const { runOne } = require('../src/runner.js');
const { getJob } = require('../src/jobs.js');
const { viewRouter } = require('../src/view-routes.js');
const { BUILT_IN } = require('../../../packages/core/research/builtins.js');

const url = process.env.TEST_DATABASE_URL;
const skip = !url && !process.env.CI ? 'set TEST_DATABASE_URL to a throwaway database' : false;

test('outcomes template: states, groups and a masked report', { skip }, async () => {
  const db = new pg.Client({ connectionString: url });
  await db.connect();
  const schema = `outcomes_${process.pid}_${Date.now()}`;
  let server;
  try {
    await db.query(`CREATE SCHEMA ${schema}`);
    await db.query(`SET search_path TO ${schema}`);
    await migrate(db, await loadMigrations(pathToFileURL(`${__dirname}/`.concat('../../../db/migrations/'))));
    const { rows: [{ id: batch }] } = await db.query(
      `INSERT INTO batch (name, suffix, owner, data_kind, resource_count, state)
       VALUES ('o', 'o', 'ann', 'synthetic', 1, 'complete') RETURNING id`);
    const ids = Array.from({ length: 60 }, (_, i) => `p${String(i).padStart(2, '0')}`);
    // 40 with the condition. After it: 20 get the outcome; 17 are followed with none; 3 are followed too briefly.
    const add = (code, date, some) => db.query(
      `INSERT INTO element_record (batch_id, resource_type, resource_id, patient_id, system, code, time_kind, time_start)
       SELECT $1, 'Condition', $2 || $3 || id, id, 's', $2, 'onset', $3 FROM unnest($4::text[]) AS id`, [batch, code, date, some]);
    await add('i', '2020-01-01', ids.slice(0, 40));
    await add('o', '2020-03-01', ids.slice(0, 20));
    await add('x', '2021-01-01', ids.slice(20, 37));
    await add('x', '2020-01-05', ids.slice(37, 60));
    await storeResources(db, { name: 'o', suffix: 'o' }, ids.map((id) => ({ resourceType: 'Patient', id, gender: 'female' })));
    const app = express();
    app.use((_req, res, next) => { res.locals.user = 'ann'; next(); });
    app.use(viewRouter(db));
    server = app.listen(0);
    const root = `http://localhost:${server.address().port}/api/batches/${batch}/research`;
    const template = BUILT_IN.find((t) => t.id === 'outcomes-after-condition');
    const made = await fetch(`${root}/run`, { method: 'POST', headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ template, elements: { condition: { system: 's', code: 'i' }, outcome: { system: 's', code: 'o' } } }) });
    assert.equal(made.status, 202);
    const { job } = await made.json();
    await runOne(db);
    const [step] = (await getJob(db, job, 'ann')).result.steps;
    assert.equal(step.result.patients, 40);
    // 3 too short is hidden, and one more with it so it cannot be worked out.
    assert.equal(step.result.states.find((s) => /too short/.test(s.name)).patients, null);
    assert.equal(step.result.states.filter((s) => s.patients === null).length, 2);
    assert.equal(step.result.bySex, null);
    const { runs: [stored] } = await (await fetch(`${root}/runs`)).json();
    const report = await (await fetch(`${root}/runs/${stored.id}/report`)).text();
    assert.match(report, /First recorded after the index/);
    assert.match(report, /none recorded is not recovery/);
    assert.doesNotMatch(report, /p0\d|\| 3 \|/);
  } finally {
    server?.close();
    await db.query(`DROP SCHEMA IF EXISTS ${schema} CASCADE`);
    await db.end();
  }
});
