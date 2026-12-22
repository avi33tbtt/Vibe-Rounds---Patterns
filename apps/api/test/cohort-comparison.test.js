const { pathToFileURL } = require('node:url');
const { test } = require('node:test');
const assert = require('node:assert/strict');
const express = require('express');
const pg = require('pg');
const { loadMigrations, migrate } = require('../../../db/migrate.js');
const { runOne } = require('../src/runner.js');
const { getJob } = require('../src/jobs.js');
const { viewRouter } = require('../src/view-routes.js');

const url = process.env.TEST_DATABASE_URL;
const skip = !url && !process.env.CI ? 'set TEST_DATABASE_URL to a throwaway database' : false;

test('comparison: groups never overlap, rows and lab flags are masked, small parts withhold it', { skip }, async () => {
  const db = new pg.Client({ connectionString: url });
  await db.connect();
  const schema = `comparison_${process.pid}_${Date.now()}`;
  let server;
  try {
    await db.query(`CREATE SCHEMA ${schema}`);
    await db.query(`SET search_path TO ${schema}`);
    await migrate(db, await loadMigrations(pathToFileURL(`${__dirname}/`.concat('../../../db/migrations/'))));
    const { rows: [{ id: batch }] } = await db.query(
      `INSERT INTO batch (name, suffix, owner, data_kind, resource_count, state)
       VALUES ('k', 'k', 'ann', 'synthetic', 1, 'complete') RETURNING id`);
    const ids = Array.from({ length: 60 }, (_, i) => `p${String(i).padStart(2, '0')}`);
    const add = (type, code, some, content = {}, flag = null) => db.query(
      `INSERT INTO element_record (batch_id, resource_type, resource_id, patient_id, system, code, time_kind, time_start, content, flag)
       SELECT $1, $2, $3 || id, id, 's', $3, 'onset', '2020-01-01', $5, $6 FROM unnest($4::text[]) AS id`,
      [batch, type, code, some, content, flag]);
    // a: patients 0 to 29. b: 30 to 59. x: 20 of a and 10 of b. rare: 2 of a. lab: everyone; 12 of a high.
    await add('Condition', 'a', ids.slice(0, 30));
    await add('Condition', 'b', ids.slice(30));
    await add('Condition', 'x', [...ids.slice(0, 20), ...ids.slice(30, 40)]);
    await add('Condition', 'rare', ids.slice(0, 2));
    await add('Condition', 'few', ids.slice(0, 3));
    const lab = { valueQuantity: { value: 7, unit: '%' } };
    await add('Observation', 'lab', ids.slice(12), lab, { interpretation: [{ coding: [{ code: 'N' }] }] });
    await add('Observation', 'lab', ids.slice(0, 12), lab, { interpretation: [{ coding: [{ code: 'H' }] }] });
    const app = express();
    app.use((_req, res, next) => { res.locals.user = 'ann'; next(); });
    app.use(viewRouter(db));
    server = app.listen(0);
    const post = (body) => fetch(`http://localhost:${server.address().port}/api/batches/${batch}/comparison`,
      { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });
    const run = async (body) => {
      const made = await post(body);
      assert.equal(made.status, 202);
      const { job } = await made.json();
      await runOne(db);
      return (await getJob(db, job, 'ann')).result;
    };
    const el = (code) => ({ system: 's', code });
    assert.equal((await post({ a: el('a'), b: el('a') })).status, 400);

    const made = await run({ a: el('a'), b: el('b'), outcome: el('x') });
    assert.deepEqual(made.groups, { a: 30, b: 30, both: 0, neither: 0 });
    assert.deepEqual(made.conditions.map((r) => [r.code, r.a.patients, r.b.patients]), [['x', 20, 10]]);
    assert.deepEqual([made.labs[0].a.patients, made.labs[0].above.a.patients, made.labs[0].above.b.patients], [30, 12, 0]);
    assert.equal(made.outcomes.a.find((s) => /index day/.test(s.name)).patients, 20);
    // 3 with both would be left over.
    assert.match((await run({ a: el('a'), b: el('few') })).withheld, /fewer than 5/);
  } finally {
    server?.close();
    await db.query(`DROP SCHEMA IF EXISTS ${schema} CASCADE`);
    await db.end();
  }
});
