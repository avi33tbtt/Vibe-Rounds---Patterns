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

test('surveillance template and route: years, change and a masked report (row P18.10)', { skip }, async () => {
  const db = new pg.Client({ connectionString: url });
  await db.connect();
  const schema = `trend_${process.pid}_${Date.now()}`;
  let server;
  try {
    await db.query(`CREATE SCHEMA ${schema}`);
    await db.query(`SET search_path TO ${schema}`);
    await migrate(db, await loadMigrations(pathToFileURL(`${__dirname}/`.concat('../../../db/migrations/'))));
    const { rows: [{ id: batch }] } = await db.query(
      `INSERT INTO batch (name, suffix, owner, data_kind, resource_count, state)
       VALUES ('t', 't', 'ann', 'synthetic', 1, 'complete') RETURNING id`);
    const ids = Array.from({ length: 40 }, (_, i) => `p${String(i).padStart(2, '0')}`);
    const add = (code, day, some) => db.query(
      `INSERT INTO element_record (batch_id, resource_type, resource_id, patient_id, system, code, time_kind, time_start)
       SELECT $1, 'Condition', $2 || $3 || id, id, 's', $2, 'onset', $3 FROM unnest($4::text[]) AS id`, [batch, code, day, some]);
    await add('x', '2020-01-01', ids);
    await add('x', '2021-01-01', ids);
    await add('c', '2020-02-01', ids.slice(0, 10));
    await add('c', '2021-02-01', ids.slice(0, 20));
    const app = express();
    app.use((_req, res, next) => { res.locals.user = 'ann'; next(); });
    app.use(viewRouter(db));
    server = app.listen(0);
    const root = `http://localhost:${server.address().port}/api/batches/${batch}`;
    const post = (path, body) => fetch(`${root}/${path}`,
      { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });
    const finish = async (made) => {
      assert.equal(made.status, 202);
      const { job } = await made.json();
      await runOne(db);
      return (await getJob(db, job, 'ann')).result;
    };
    const condition = { system: 's', code: 'c' };
    assert.equal((await post('surveillance', { system: 's', code: 'none' })).status, 400);
    const direct = await finish(await post('surveillance', condition));
    const template = BUILT_IN.find((t) => t.id === 'trend-by-period');
    const [step] = (await finish(await post('research/run', { template, elements: { condition } }))).steps;
    assert.deepEqual(step.result.periods, direct.periods);
    assert.deepEqual(direct.periods.map((p) => [p.year, p.patients, p.change]), [['2020', 10, null], ['2021', 20, 0.25]]);
    const { runs: [stored] } = await (await fetch(`${root}/research/runs`)).json();
    const report = await (await fetch(`${root}/research/runs/${stored.id}/report`)).text();
    assert.match(report, /\+25 points/);
    assert.match(report, /not an outbreak signal/);
    assert.doesNotMatch(report, /p0\d/);
  } finally {
    server?.close();
    await db.query(`DROP SCHEMA IF EXISTS ${schema} CASCADE`);
    await db.end();
  }
});
