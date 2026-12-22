const { pathToFileURL } = require('node:url');
const { test } = require('node:test');
const assert = require('node:assert/strict');
const express = require('express');
const pg = require('pg');
const { loadMigrations, migrate } = require('../../../db/migrate.js');
const { getJob } = require('../src/jobs.js');
const { runOne } = require('../src/runner.js');
const { patternRouter } = require('../src/pattern-routes.js');
const { groupsOf } = require('../src/pattern-groups.js');

const url = process.env.TEST_DATABASE_URL;
const skip = !url && !process.env.CI ? 'set TEST_DATABASE_URL to a throwaway database' : false;

test('groups: a small group cannot be worked out from the others (ND-2)', () => {
  const t = (patients, completed) => ({ patients, completed });
  const shown = (tallies) => groupsOf(tallies).filter((g) => g.patients !== null).map((g) => g.name);
  assert.deepEqual(shown({ a: t(50, 20), b: t(30, 10) }), ['a', 'b']);
  assert.deepEqual(shown({ a: t(50, 20), b: t(3, 1) }), []); // b is the whole less a
  assert.deepEqual(shown({ a: t(50, 20), b: t(30, 10), c: t(3, 1) }), ['a']);
  assert.deepEqual(shown({ a: t(50, 20), b: t(30, 10), c: t(0, 0) }), ['a', 'b']);
});

test('the same chain with and without an element, and by sex, for the batch owner only', { skip }, async () => {
  assert.ok(url, 'TEST_DATABASE_URL is not set');
  const db = new pg.Client({ connectionString: url });
  await db.connect();
  const schema = `pattern_groups_${process.pid}_${Date.now()}`;
  let server;
  try {
    await db.query(`CREATE SCHEMA ${schema}`);
    await db.query(`SET search_path TO ${schema}`);
    await migrate(db, await loadMigrations(pathToFileURL(`${__dirname}/`.concat('../../../db/migrations/'))));
    const { rows: [{ id: batch }] } = await db.query(
      `INSERT INTO batch (name, suffix, owner, data_kind, resource_count, state)
       VALUES ('g', 'g', 'ann', 'synthetic', 1, 'complete') RETURNING id`);
    // 40 with step 1. The first 20 have element 9; of them 15 complete, of the other 20, 5 do.
    const records = [];
    for (let i = 0; i < 40; i += 1) {
      const patient = `p${i}`;
      records.push({ patient, code: '1', time: '2020-01-01' });
      if (i < 15 || (i >= 20 && i < 25)) records.push({ patient, code: '2', time: '2020-02-01' });
      if (i < 20) records.push({ patient, code: '9', time: '2019-01-01' });
    }
    await db.query(
      `INSERT INTO element_record (batch_id, resource_type, resource_id, patient_id, system, code, time_kind, time_start)
       SELECT $1, 'Condition', x.patient || '-' || x.code, x.patient, 's', x.code, 'onset', x.time
       FROM jsonb_to_recordset($2::jsonb) AS x(patient text, code text, time text)`, [batch, JSON.stringify(records)]);

    let user = 'ann';
    const app = express();
    app.use((_req, res, next) => { res.locals.user = user; next(); });
    app.use(patternRouter(db));
    server = app.listen(0);
    const definition = { a: { system: 's', code: '1' }, b: { system: 's', code: '2' } };
    const post = (body) => fetch(`http://localhost:${server.address().port}/api/pattern-groups`, {
      method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ definition, batch, ...body }),
    });
    const run = async (body) => {
      const { job } = await (await post(body)).json();
      await runOne(db);
      return (await getJob(db, job, 'ann')).result.groups.map((g) => [g.name, g.patients, g.completed]);
    };
    assert.deepEqual(await run({ by: 'element', element: { system: 's', code: '9' } }), [['with', 20, 15], ['without', 20, 5]]);
    assert.deepEqual(await run({ by: 'sex' }), [['unknown', 40, 20]]); // no Patient resources
    assert.equal((await post({ by: 'element', element: { system: 's', code: '2' } })).status, 400);
    assert.equal((await post({ by: 'weight' })).status, 400);
    user = 'bob';
    assert.equal((await post({ by: 'age' })).status, 404);
  } finally {
    server?.close();
    await db.query(`DROP SCHEMA IF EXISTS ${schema} CASCADE`);
    await db.end();
  }
});
