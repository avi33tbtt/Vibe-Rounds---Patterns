const { pathToFileURL } = require('node:url');
const { test } = require('node:test');
const assert = require('node:assert/strict');
const express = require('express');
const pg = require('pg');
const { loadMigrations, migrate } = require('../../../db/migrate.js');
const { getJob } = require('../src/jobs.js');
const { runOne } = require('../src/runner.js');
const { viewRouter } = require('../src/view-routes.js');

const url = process.env.TEST_DATABASE_URL;
const skip = !url && !process.env.CI ? 'set TEST_DATABASE_URL to a throwaway database' : false;

test('similar group over two chunks: who and why, group beside batch, small group hidden, owner only', { skip }, async () => {
  assert.ok(url, 'TEST_DATABASE_URL is not set');
  const db = new pg.Client({ connectionString: url });
  await db.connect();
  const schema = `similar_group_${process.pid}_${Date.now()}`;
  let server;
  try {
    await db.query(`CREATE SCHEMA ${schema}`);
    await db.query(`SET search_path TO ${schema}`);
    await migrate(db, await loadMigrations(pathToFileURL(`${__dirname}/`.concat('../../../db/migrations/'))));
    const { rows: [{ id: batch }] } = await db.query(
      `INSERT INTO batch (name, suffix, owner, data_kind, resource_count, state)
       VALUES ('h', 'h', 'ann', 'synthetic', 1, 'complete') RETURNING id`);
    // 60 patients. a: the first 30. b: the first 20. r: the last 3. Everyone has a number, n.
    const records = Array.from({ length: 60 }, (_, i) => `p${String(i).padStart(2, '0')}`).flatMap((id, i) => [
      { id, type: 'Observation', code: 'n', content: { valueQuantity: { value: 1 } } },
      ...(i < 30 ? [{ id, type: 'Condition', code: 'a' }] : []),
      ...(i < 20 ? [{ id, type: 'Condition', code: 'b' }] : []),
      ...(i >= 57 ? [{ id, type: 'Condition', code: 'r' }] : []),
    ]);
    await db.query(
      `INSERT INTO element_record (batch_id, resource_type, resource_id, patient_id, system, code, time_kind, time_start, content)
       SELECT $1, x.type, x.id || x.code, x.id, 's', x.code, 'onset', '2020-06-01', x.content
       FROM jsonb_to_recordset($2::jsonb) AS x(id text, type text, code text, content jsonb)`, [batch, JSON.stringify(records)]);

    let user = 'ann';
    const app = express();
    app.use((_req, res, next) => { res.locals.user = user; next(); });
    app.use(viewRouter(db));
    server = app.listen(0);
    const post = (body) => fetch(`http://localhost:${server.address().port}/api/batches/${batch}/similar-group`, {
      method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body),
    });
    const run = async (body) => {
      const made = await post(body);
      assert.equal(made.status, 202);
      const { job } = await made.json();
      await runOne(db);
      return getJob(db, job, 'ann');
    };
    const has = (code) => ({ lens: 'diagnosis', system: 's', code });

    const { result, total } = await run({ mode: 'all', features: [has('a')] });
    assert.equal(total, 2);
    assert.deepEqual([result.patients, result.batchPatients, result.list.length], [30, 60, 30]);
    assert.deepEqual(result.list[0], { id: 'p00', matched: [0] });
    assert.deepEqual(result.comorbidities.map((c) => [c.code, c.patients, c.batchPatients]), [['b', 20, 20]]);

    // A profile keeps its own elements in the variation and says how much each patient overlaps.
    const elements = ['a', 'b'].map((code) => ({ system: 's', code }));
    const profile = (await run({ mode: 'all', features: [{ lens: 'profile', elements, overlap: 0.5 }] })).result;
    assert.deepEqual([profile.patients, profile.list[0].overlap, profile.list[29].overlap], [30, 1, 0.5]);
    assert.deepEqual(profile.comorbidities.map((c) => c.code), ['a', 'b']);

    const small = (await run({ mode: 'all', features: [has('r')] })).result;
    assert.equal(small.patients, '<5');
    assert.equal(small.list, undefined);
    assert.equal(small.comorbidities, undefined);

    assert.equal((await post({ mode: 'all', features: [] })).status, 400);
    assert.equal((await post({ mode: 'all', features: [{ lens: 'diagnosis' }] })).status, 400);
    const lab = { lens: 'labFlag', system: 's', code: 'n', pick: 'latest', is: 'high' };
    assert.equal((await post({ mode: 'all', features: [lab] })).status, 400); // not served until P13.8
    user = 'bob';
    assert.equal((await post({ mode: 'all', features: [has('a')] })).status, 404);
  } finally {
    server?.close();
    await db.query(`DROP SCHEMA IF EXISTS ${schema} CASCADE`);
    await db.end();
  }
});
