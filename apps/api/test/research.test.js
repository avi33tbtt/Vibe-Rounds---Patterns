const { createHash } = require('node:crypto');
const { pathToFileURL } = require('node:url');
const { test } = require('node:test');
const assert = require('node:assert/strict');
const pg = require('pg');
const express = require('express');
const { loadMigrations, migrate } = require('../../../db/migrate.js');
const { getJob } = require('../src/jobs.js');
const { runOne } = require('../src/runner.js');
const { storeResources } = require('../src/batches.js');
const { viewRouter } = require('../src/view-routes.js');
const { BUILT_IN } = require('../../../packages/core/research/builtins.js');

const url = process.env.TEST_DATABASE_URL;
const skip = !url && !process.env.CI ? 'set TEST_DATABASE_URL to a throwaway database' : false;

const template = {
  id: 'profile', version: 1, title: 'Profile', question: 'Who has it?', mission: 'characterize',
  slots: [{ name: 'condition', label: 'The condition' }], cohort: { include: ['condition'] },
  steps: [{ op: 'overview' }, { op: 'coverage' }], limits: ['Describes records only.'],
};

test('research: feasibility over two chunks, and bad input is refused', { skip }, async () => {
  const db = new pg.Client({ connectionString: url });
  await db.connect();
  const schema = `research_${process.pid}_${Date.now()}`;
  let server;
  try {
    await db.query(`CREATE SCHEMA ${schema}`);
    await db.query(`SET search_path TO ${schema}`);
    await migrate(db, await loadMigrations(pathToFileURL(`${__dirname}/`.concat('../../../db/migrations/'))));
    const { rows: [{ id: batch }] } = await db.query(
      `INSERT INTO batch (name, suffix, owner, data_kind, resource_count, state)
       VALUES ('r', 'r', 'ann', 'synthetic', 1, 'complete') RETURNING id`);
    // 70 patients; 60 have condition 1, the first 30 of them again a year later.
    const ids = Array.from({ length: 70 }, (_, i) => `p${String(i).padStart(2, '0')}`);
    const insert = (code, day, some) => db.query(
      `INSERT INTO element_record (batch_id, resource_type, resource_id, patient_id, system, code, time_kind, time_start)
       SELECT $1, 'Condition', $2 || $3 || id, id, 's', $2, 'onset', $3 FROM unnest($4::text[]) AS id`,
      [batch, code, day, some]);
    await insert('1', '2020-01-01', ids.slice(0, 60));
    await insert('1', '2021-01-01', ids.slice(0, 30));
    await insert('2', '2020-01-01', ids.slice(60));
    await storeResources(db, { name: 'r', suffix: 'r' }, ids.map((id) => ({ resourceType: 'Patient', id, gender: 'female' })));

    const app = express();
    app.use((_req, res, next) => { res.locals.user = 'ann'; next(); });
    app.use(viewRouter(db));
    server = app.listen(0);
    const post = (path, body) => fetch(`http://localhost:${server.address().port}/api/batches/${batch}/research/${path}`,
      { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });
    const run = async (path, body) => {
      const made = await post(path, body);
      assert.equal(made.status, 202);
      const { job } = await made.json();
      await runOne(db);
      return (await getJob(db, job, 'ann')).result;
    };
    const elements = { condition: { system: 's', code: '1' } };
    const found = await run('feasibility', { template, elements });
    assert.deepEqual([found.eligible, found.of, found.runnable], [60, 70, true]);
    assert.deepEqual(found.followUp.map((f) => [f.name, f.patients]), [['enough', 30], ['short', 30]]);
    assert.deepEqual(found.coverage.map((g) => g.patients), [0, 0, 60, 0]);
    // Row P16.4: the steps count the eligible patients only, and the run is kept and cannot be changed.
    const ran = await run('run', { template, elements });
    assert.deepEqual(ran.steps.map((s) => [s.op, s.result.patients]), [['overview', 60], ['coverage', 60]]);
    assert.deepEqual([ran.template, ran.feasibility.eligible], [{ id: 'profile', version: 1 }, 60]);
    const listed = await (await fetch(`http://localhost:${server.address().port}/api/batches/${batch}/research/runs`)).json();
    assert.deepEqual(listed.runs.map((r) => [r.templateId, r.templateVersion, r.result.feasibility.eligible]), [['profile', 1, 60]]);
    await assert.rejects(db.query('DELETE FROM research_run'), /append only/);
    // Row P16.14: the report's checksum matches its text, and no patient id is in it.
    const root = `http://localhost:${server.address().port}/api/batches/${batch}/research/runs`;
    const report = await (await fetch(`${root}/${listed.runs[0].id}/report`)).text();
    const [body, manifest] = report.split('\n---\n');
    assert.ok(manifest.includes(createHash('sha256').update(body).digest('hex')));
    assert.match(body, /Method and limits/);
    assert.doesNotMatch(body, /\bp\d\d\b/);
    assert.equal((await fetch(`${root}/999999/report`)).status, 404);
    // Rows P16.8 on: every built-in runs to the end, one result for each step.
    for (const built of BUILT_IN) {
      const slots = Object.fromEntries(built.slots.map((slot) => [slot.name, elements.condition]));
      const done = await run('run', { template: built, elements: slots });
      if (built.id !== 'condition-pathway') assert.deepEqual(done.steps.map((s) => s.op), built.steps.map((s) => s.op), built.id);
      else assert.deepEqual([done.steps.length, done.includes.length], [4, 2]);
    }
    // Row P16.12: each save is a new version, the latest is listed, and a built-in name is refused.
    const library = `http://localhost:${server.address().port}/api/research/templates`;
    const save = (body) => fetch(library, { method: 'POST', headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ template: body }) });
    assert.equal((await (await save({ ...template, id: 'mine' })).json()).version, 1);
    assert.equal((await (await save({ ...template, id: 'mine', title: 'Changed' })).json()).version, 2);
    assert.equal((await save({ ...template, id: BUILT_IN[0].id })).status, 400);
    const { templates } = await (await fetch(library)).json();
    assert.deepEqual(templates.filter((t) => t.own).map((t) => [t.id, t.version, t.title]), [['mine', 2, 'Changed']]);
    await assert.rejects(db.query('UPDATE research_template SET version = 9'), /append only/);
    assert.equal((await post('feasibility', { template, elements: {} })).status, 400);
    assert.equal((await post('feasibility', { template: { ...template, sql: 'x' }, elements })).status, 400);
  } finally {
    server?.close();
    await db.query(`DROP SCHEMA IF EXISTS ${schema} CASCADE`);
    await db.end();
  }
});
