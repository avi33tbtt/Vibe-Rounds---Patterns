// Exit check of phase P18 (row P18.11): each category template runs from question to report, its counts agree
// with the tabs (ND-15), and no export holds a count of 1 to 4 or a patient id (ND-2).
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
const { CATEGORIES } = require('../../../packages/core/research/template.js');

const url = process.env.TEST_DATABASE_URL;
const skip = !url && !process.env.CI ? 'set TEST_DATABASE_URL to a throwaway database' : false;

test('P18 exit: four category templates agree with the tabs and export masked', { skip }, async () => {
  const db = new pg.Client({ connectionString: url });
  await db.connect();
  const schema = `p18exit_${process.pid}_${Date.now()}`;
  let server;
  try {
    await db.query(`CREATE SCHEMA ${schema}`);
    await db.query(`SET search_path TO ${schema}`);
    await migrate(db, await loadMigrations(pathToFileURL(`${__dirname}/`.concat('../../../db/migrations/'))));
    const { rows: [{ id: batch }] } = await db.query(
      `INSERT INTO batch (name, suffix, owner, data_kind, resource_count, state)
       VALUES ('x', 'x', 'ann', 'synthetic', 1, 'complete') RETURNING id`);
    const ids = Array.from({ length: 70 }, (_, i) => `p${String(i).padStart(2, '0')}`);
    const add = (type, code, day, some) => db.query(
      `INSERT INTO element_record (batch_id, resource_type, resource_id, patient_id, system, code, time_kind, time_start, content)
       SELECT $1, $2, $3 || $4 || id, id, 's', $3, 'effective', $4, '{"valueQuantity":{"value":1}}' FROM unnest($5::text[]) AS id`,
      [batch, type, code, day, some]);
    // c: 40 patients, d: the other 30. Small groups on purpose: rare (3), o in d (2), t2 missing for 2.
    await add('Condition', 'c', '2020-01-01', ids.slice(0, 40));
    await add('Condition', 'd', '2020-01-01', ids.slice(40));
    await add('Condition', 'rare', '2020-01-02', ids.slice(0, 3));
    await add('Condition', 'o', '2020-03-01', [...ids.slice(0, 20), ...ids.slice(40, 42)]);
    await add('Observation', 't1', '2020-02-01', ids.slice(0, 40));
    await add('Observation', 't2', '2020-04-01', ids.slice(0, 38));
    await add('Condition', 'x', '2021-06-01', ids);
    await storeResources(db, { name: 'x', suffix: 'x' }, ids.map((id, i) => ({
      resourceType: 'Patient', id, gender: i % 2 ? 'female' : 'male', birthDate: '1970-01-01' })));
    const app = express();
    app.use((_req, res, next) => { res.locals.user = 'ann'; next(); });
    app.use(viewRouter(db));
    server = app.listen(0);
    const root = `http://localhost:${server.address().port}/api/batches/${batch}`;
    const start = async (path, body) => {
      const made = await fetch(`${root}/${path}`,
        { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });
      assert.equal(made.status, 202, path);
      const { job } = await made.json();
      await runOne(db);
      return (await getJob(db, job, 'ann')).result;
    };
    const el = (code) => ({ system: 's', code });
    const holders = async (code) => (await start('population/element', el(code))).patients;
    const run = async (id, elements) => {
      const ran = await start('research/run', { template: BUILT_IN.find((t) => t.id === id), elements });
      assert.equal(ran.feasibility.runnable, true, id);
      return ran.steps[0].result;
    };

    const made = BUILT_IN.filter((t) => t.category);
    assert.deepEqual(made.map((t) => t.category), CATEGORIES);

    const outcomes = await run('outcomes-after-condition', { condition: el('c'), outcome: el('o') });
    assert.equal(outcomes.patients, await holders('c'));
    const { groups } = await run('two-group-comparison', { groupA: el('c'), groupB: el('d'), outcome: el('o') });
    assert.deepEqual([groups.a + groups.both, groups.b + groups.both], [await holders('c'), await holders('d')]);
    const { investigations } = await run('diagnostic-care-pathway', { condition: el('c') });
    assert.equal(investigations.first.find((r) => r.steps[0].code === 't1').patients, await holders('t1'));
    // 38 of 40 would give the other 2 away.
    assert.ok(!investigations.transitions.some((r) => r.steps.map((s) => s.code).join() === 't1,t2'));
    const { periods } = await run('trend-by-period', { condition: el('c') });
    const [first] = periods;
    const year = await start('population/overview', { filter: { by: 'year', value: '2020' } });
    assert.deepEqual([first.year, first.recorded, first.patients], ['2020', year.patients, await holders('c')]);

    const { runs } = await (await fetch(`${root}/research/runs`)).json();
    assert.equal(runs.length, 4);
    for (const stored of runs) {
      const report = await (await fetch(`${root}/research/runs/${stored.id}/report`)).text();
      assert.match(report, /Method and limits/);
      assert.doesNotMatch(report, /p\d\d\b|\| [1-4] \||patients:? [1-4]\b/i, stored.templateId);
    }
  } finally {
    server?.close();
    await db.query(`DROP SCHEMA IF EXISTS ${schema} CASCADE`);
    await db.end();
  }
});
