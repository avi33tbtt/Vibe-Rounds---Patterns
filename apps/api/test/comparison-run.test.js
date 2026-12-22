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

test('comparison template: two groups in a run and a masked report (row P18.6)', { skip }, async () => {
  const db = new pg.Client({ connectionString: url });
  await db.connect();
  const schema = `comparerun_${process.pid}_${Date.now()}`;
  let server;
  try {
    await db.query(`CREATE SCHEMA ${schema}`);
    await db.query(`SET search_path TO ${schema}`);
    await migrate(db, await loadMigrations(pathToFileURL(`${__dirname}/`.concat('../../../db/migrations/'))));
    const { rows: [{ id: batch }] } = await db.query(
      `INSERT INTO batch (name, suffix, owner, data_kind, resource_count, state)
       VALUES ('c', 'c', 'ann', 'synthetic', 1, 'complete') RETURNING id`);
    const ids = Array.from({ length: 60 }, (_, i) => `p${String(i).padStart(2, '0')}`);
    const add = (code, some) => db.query(
      `INSERT INTO element_record (batch_id, resource_type, resource_id, patient_id, system, code, time_kind, time_start)
       SELECT $1, 'Condition', $2 || id, id, 's', $2, 'onset', '2020-01-01' FROM unnest($3::text[]) AS id`, [batch, code, some]);
    await add('a', ids.slice(0, 30));
    await add('b', ids.slice(30));
    await add('o', [...ids.slice(0, 20), ...ids.slice(30, 32)]);
    const app = express();
    app.use((_req, res, next) => { res.locals.user = 'ann'; next(); });
    app.use(viewRouter(db));
    server = app.listen(0);
    const root = `http://localhost:${server.address().port}/api/batches/${batch}/research`;
    const template = BUILT_IN.find((t) => t.id === 'two-group-comparison');
    const el = (code) => ({ system: 's', code });
    const made = await fetch(`${root}/run`, { method: 'POST', headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ template, elements: { groupA: el('a'), groupB: el('b'), outcome: el('o') } }) });
    assert.equal(made.status, 202);
    const { job } = await made.json();
    await runOne(db);
    const [step] = (await getJob(db, job, 'ann')).result.steps;
    assert.deepEqual(step.result.groups, { a: 30, b: 30, both: 0, neither: 0 });
    assert.ok(step.result.outcomes.b.some((s) => s.patients === null));
    const { runs: [stored] } = await (await fetch(`${root}/runs`)).json();
    const report = await (await fetch(`${root}/runs/${stored.id}/report`)).text();
    assert.match(report, /two-group-comparison/);
    assert.match(report, /no treatment effect/);
    assert.doesNotMatch(report, /p0\d|patients [1-4]\b/);
  } finally {
    server?.close();
    await db.query(`DROP SCHEMA IF EXISTS ${schema} CASCADE`);
    await db.end();
  }
});
