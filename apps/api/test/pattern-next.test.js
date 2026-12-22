const { pathToFileURL } = require('node:url');
const { test } = require('node:test');
const assert = require('node:assert/strict');
const pg = require('pg');
const express = require('express');
const { loadMigrations, migrate } = require('../../../db/migrate.js');
const { addJob, getJob } = require('../src/jobs.js');
const { runOne } = require('../src/runner.js');
const { patternBranchesJob } = require('../src/pattern-branches.js');
const { readTimes } = require('../src/pattern-evidence.js');
const { patternRouter } = require('../src/pattern-routes.js');
const { definePattern } = require('../../../packages/core/patterns/definition.js');

const url = process.env.TEST_DATABASE_URL;
const skip = !url && !process.env.CI ? 'set TEST_DATABASE_URL to a throwaway database' : false;

test('what comes next: counts agree with the longer pattern, beside base rate, small counts hidden (ND-2)', { skip }, async () => {
  assert.ok(url, 'TEST_DATABASE_URL is not set');
  const db = new pg.Client({ connectionString: url });
  await db.connect();
  const schema = `next_job_${process.pid}_${Date.now()}`;
  try {
    await db.query(`CREATE SCHEMA ${schema}`);
    await db.query(`SET search_path TO ${schema}`);
    await migrate(db, await loadMigrations(pathToFileURL(`${__dirname}/`.concat('../../../db/migrations/'))));
    const { rows: [{ id: batch }] } = await db.query(
      `INSERT INTO batch (name, suffix, owner, data_kind, resource_count) VALUES ('n', 'n', 'ann', 'synthetic', 1) RETURNING id`);
    // 60 patients, two chunks. All have 1 then 2. 3 follows for 40, 4 for 58, 5 for 3; 6 comes before for 10.
    const records = [];
    for (let i = 0; i < 60; i += 1) {
      const patient = `p${String(i).padStart(2, '0')}`;
      const put = (code, time) => records.push({ id: `${patient}-${code}`, patient, code, time });
      put('1', '2020-01-01');
      put('2', '2020-02-01');
      if (i < 40) put('3', '2020-03-01');
      if (i < 58) put('4', '2020-03-01');
      if (i < 3) put('5', '2020-03-01');
      if (i < 10) put('6', '2019-01-01');
    }
    await db.query(
      `INSERT INTO element_record (batch_id, resource_type, resource_id, patient_id, system, code, time_kind, time_start)
       SELECT $1, 'Condition', x.id, x.patient, 's', x.code, 'onset', x.time
       FROM jsonb_to_recordset($2::jsonb) AS x(id text, patient text, code text, time text)`, [batch, JSON.stringify(records)]);

    const { definition } = definePattern({ a: { system: 's', code: '1' }, b: { system: 's', code: '2' } });
    const id = await addJob(db, 'ann', 'pattern-next', { definition, batch, patients: 60 });
    await runOne(db);
    const job = await getJob(db, id, 'ann');
    assert.deepEqual([job.state, job.progress, job.total], ['done', 2, 2]);
    assert.equal(job.result.completed, 60);
    assert.deepEqual(job.result.elements.map((e) => [e.code, e.patients, e.share, e.baseRate]), [
      ['4', null, null, null], // within 4 of everyone, both ways
      ['3', 40, 40 / 60, 40 / 60],
    ]);

    // Paths after step 2 (row P14.5): everyone at the step is counted, and parts under 5 are pooled.
    const paths = await addJob(db, 'ann', 'pattern-branches', { definition, step: 2, batch, patients: 60 });
    await runOne(db);
    const { result } = await getJob(db, paths, 'ann');
    assert.equal(result.tree.patients, 60);
    const listed = [...result.tree.branches, ...result.tree.ends];
    assert.equal(listed.reduce((sum, part) => sum + part.patients, result.tree.other), 60);
    assert.ok(listed.every((part) => part.patients >= 5));
    assert.ok(result.tree.other === 0 || result.tree.other >= 5);
    assert.equal(patternBranchesJob.total({ patients: 60 }), 2);

    // Discovery (row P14.6): each listed count is what the pattern made of that chain completes.
    const discovery = await addJob(db, 'ann', 'pattern-discover', { windowDays: 90, batch, patients: 60 });
    for (;;) {
      await runOne(db);
      if (!['queued', 'running'].includes((await getJob(db, discovery, 'ann')).state)) break;
    }
    const { chains } = (await getJob(db, discovery, 'ann')).result;
    const oneTwo = chains.find((c) => c.steps.map((s) => s.code).join() === '1,2');
    assert.equal(oneTwo.patients, 60);
    assert.ok(chains.every((c) => c.patients === null || c.patients >= 5));

    // The route starts the job for the batch owner only, and refuses a bad definition.
    let user = 'ann';
    const app = express();
    app.use((_req, res, next) => { res.locals.user = user; next(); });
    app.use(patternRouter(db));
    const server = app.listen(0);
    try {
      await db.query(`UPDATE batch SET state = 'complete' WHERE id = $1`, [batch]);
      const post = async (body) => (await fetch(`http://localhost:${server.address().port}/api/pattern-next`, {
        method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body),
      })).status;
      assert.equal(await post({ definition, batch }), 202);
      assert.equal(await post({ definition: { a: definition.a }, batch }), 400);
      user = 'bob';
      assert.equal(await post({ definition, batch }), 404);
    } finally {
      server.close();
    }
  } finally {
    await db.query(`DROP SCHEMA IF EXISTS ${schema} CASCADE`);
    await db.end();
  }
});

test('lab steps: above, below, rising and falling are read from the stored results (row P14.3)', { skip }, async () => {
  assert.ok(url, 'TEST_DATABASE_URL is not set');
  const db = new pg.Client({ connectionString: url });
  await db.connect();
  const schema = `lab_step_${process.pid}_${Date.now()}`;
  try {
    await db.query(`CREATE SCHEMA ${schema}`);
    await db.query(`SET search_path TO ${schema}`);
    await migrate(db, await loadMigrations(pathToFileURL(`${__dirname}/`.concat('../../../db/migrations/'))));
    const { rows: [{ id: batch }] } = await db.query(
      `INSERT INTO batch (name, suffix, owner, data_kind, resource_count) VALUES ('l', 'l', 'ann', 'synthetic', 1) RETURNING id`);
    // One patient: diagnosis d, then lab x at 1, 2 and 3, the last flagged high by the file.
    const put = (id, code, time, content, flag) => db.query(
      `INSERT INTO element_record (batch_id, resource_type, resource_id, patient_id, system, code, time_kind, time_start,
         content, flag) VALUES ($1, 'Observation', $2, 'p', 's', $3, 'effective', $4, $5, $6)`,
      [batch, id, code, time, content, flag]);
    await put('1', 'd', '2020-01-01', {}, {});
    for (const [i, time] of ['2020-01-10', '2020-02-10', '2020-03-10'].entries()) {
      await put(`x${i}`, 'x', time, { valueQuantity: { value: i + 1, unit: 'u' } },
        i === 2 ? { interpretation: [{ coding: [{ code: 'H' }] }] } : {});
    }
    const times = async (is) => {
      const { definition } = definePattern({ a: { system: 's', code: 'd' }, b: { system: 's', code: 'x', ...(is && { is }) } });
      return (await readTimes(db, batch, definition, 0, 10))[0].b.sort();
    };
    assert.equal((await times()).length, 3);
    assert.deepEqual(await times('above'), ['2020-03-10']);
    assert.deepEqual(await times('below'), []);
    assert.deepEqual(await times('rising'), ['2020-03-10']);
    assert.deepEqual(await times('falling'), []);
  } finally {
    await db.query(`DROP SCHEMA IF EXISTS ${schema} CASCADE`);
    await db.end();
  }
});
