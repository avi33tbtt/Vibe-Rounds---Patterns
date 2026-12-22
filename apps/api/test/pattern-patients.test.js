const { pathToFileURL } = require('node:url');
const { test } = require('node:test');
const assert = require('node:assert/strict');
const express = require('express');
const pg = require('pg');
const { loadMigrations, migrate } = require('../../../db/migrate.js');
const { getJob } = require('../src/jobs.js');
const { runOne } = require('../src/runner.js');
const { patternRouter } = require('../src/pattern-routes.js');
const { definePattern } = require('../../../packages/core/patterns/definition.js');

const url = process.env.TEST_DATABASE_URL;
const skip = !url && !process.env.CI ? 'set TEST_DATABASE_URL to a throwaway database' : false;

test('patients at a step: the owner gets who completed and who stopped, others nothing (ND-7)', { skip }, async () => {
  assert.ok(url, 'TEST_DATABASE_URL is not set');
  const db = new pg.Client({ connectionString: url });
  await db.connect();
  const schema = `step_patients_${process.pid}_${Date.now()}`;
  let server;
  try {
    await db.query(`CREATE SCHEMA ${schema}`);
    await db.query(`SET search_path TO ${schema}`);
    await migrate(db, await loadMigrations(pathToFileURL(`${__dirname}/`.concat('../../../db/migrations/'))));
    const { rows: [{ id: batch }] } = await db.query(
      `INSERT INTO batch (name, suffix, owner, data_kind, resource_count, state)
       VALUES ('n', 'n', 'ann', 'synthetic', 1, 'complete') RETURNING id`);
    // done: 1, 2, 3. two: 1, 2. one: 1 only. none: no step 1.
    const records = [['done', '1', '2020-01-01'], ['done', '2', '2020-02-01'], ['done', '3', '2020-03-01'],
      ['two', '1', '2020-01-01'], ['two', '2', '2020-02-01'], ['one', '1', '2020-01-01'], ['none', '2', '2020-01-01']];
    for (const [patient, code, time] of records) {
      await db.query(
        `INSERT INTO element_record (batch_id, resource_type, resource_id, patient_id, system, code, time_kind, time_start)
         VALUES ($1, 'Condition', $2, $3, 's', $4, 'onset', $5)`, [batch, `${patient}-${code}`, patient, code, time]);
    }
    const { definition, hash } = definePattern({ steps: ['1', '2', '3'].map((code) => ({ system: 's', code })) });
    const { rows: [{ id: pattern }] } = await db.query(`INSERT INTO pattern (owner, name) VALUES ('ann', 'p') RETURNING id`);
    await db.query('INSERT INTO pattern_version (pattern_id, version, definition, hash) VALUES ($1, 1, $2, $3)', [pattern, definition, hash]);
    const { rows: [{ id: run }] } = await db.query(
      'INSERT INTO evidence_run (owner, pattern_id, version, batch_id, result) VALUES ($1, $2, 1, $3, $4) RETURNING id',
      ['ann', pattern, batch, { definition }]);

    let user = 'bob';
    const app = express();
    app.use((_req, res, next) => { res.locals.user = user; next(); });
    app.use(patternRouter(db));
    server = app.listen(0);
    const post = () => fetch(`http://localhost:${server.address().port}/api/patterns/${pattern}/runs/${run}/patients`, { method: 'POST' });
    assert.equal((await post()).status, 404);
    user = 'ann';
    const made = await post();
    assert.equal(made.status, 202);
    const { job } = await made.json();
    await runOne(db);
    const done = await getJob(db, job, 'ann');
    assert.equal(done.state, 'done');
    assert.deepEqual(done.result.groups.map((g) => g.map(([id]) => id)), [['one'], ['two'], ['done']]);
  } finally {
    server?.close();
    await db.query(`DROP SCHEMA IF EXISTS ${schema} CASCADE`);
    await db.end();
  }
});
