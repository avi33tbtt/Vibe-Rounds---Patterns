const { pathToFileURL } = require('node:url');
const { test } = require('node:test');
const assert = require('node:assert/strict');
const express = require('express');
const pg = require('pg');
const { loadMigrations, migrate } = require('../../../db/migrate.js');
const { getJob } = require('../src/jobs.js');
const { runOne } = require('../src/runner.js');
const { storeResources } = require('../src/batches.js');
const { viewRouter } = require('../src/view-routes.js');
const { conditionsOf } = require('../src/population-conditions.js');

const url = process.env.TEST_DATABASE_URL;
const skip = !url && !process.env.CI ? 'set TEST_DATABASE_URL to a throwaway database' : false;

test('condition pairs and years: nothing under 5 can be worked out (ND-2)', () => {
  const row = (code, patients) => ({ system: 's', code, kind: 'diagnosis', meaning: null, patients });
  const pair = (a, b) => JSON.stringify([`s|${a}`, `s|${b}`]);
  const made = conditionsOf({
    pairs: { [pair('a', 'b')]: 10, [pair('a', 'c')]: 18 },
    years: { 's|a': { 2019: 27, 2020: 3 }, 's|b': { 2019: 15, 2020: 8, 2021: 7 }, 's|c': { 2020: 20 } },
  }, [row('a', 40), row('b', 30), row('c', 20)], 100);
  // c without a would be 2 patients; b and c is never recorded.
  assert.deepEqual(made.pairs, [[40, 10, null], [10, 30, null], [null, null, 20]]);
  assert.deepEqual(made.years.columns, ['2019', '2020', '2021']);
  assert.deepEqual(made.years.rows, [[null, null, 0], [15, 8, 7], [0, 20, 0]]);
});

test('conditions and findings by sex and age: counts over two chunks, small cells hidden (ND-2)', { skip }, async () => {
  assert.ok(url, 'TEST_DATABASE_URL is not set');
  const db = new pg.Client({ connectionString: url });
  await db.connect();
  const schema = `population_groups_${process.pid}_${Date.now()}`;
  let server;
  try {
    await db.query(`CREATE SCHEMA ${schema}`);
    await db.query(`SET search_path TO ${schema}`);
    await migrate(db, await loadMigrations(pathToFileURL(`${__dirname}/`.concat('../../../db/migrations/'))));
    const { rows: [{ id: batch }] } = await db.query(
      `INSERT INTO batch (name, suffix, owner, data_kind, resource_count, state)
       VALUES ('h', 'h', 'ann', 'synthetic', 1, 'complete') RETURNING id`);
    // 60 patients, 30 of each sex, all born 1950. c: 20 women and 10 men. f: 3 patients. n has a number.
    const ids = Array.from({ length: 60 }, (_, i) => `p${String(i).padStart(2, '0')}`);
    const records = ids.flatMap((id, i) => [
      { id, type: 'Observation', code: 'n', content: { valueQuantity: { value: 1 } } },
      ...(i < 20 || (i >= 30 && i < 40) ? [{ id, type: 'Condition', code: 'c' }] : []),
      ...(i < 3 ? [{ id, type: 'Observation', code: 'f' }] : []),
    ]);
    await db.query(
      `INSERT INTO element_record (batch_id, resource_type, resource_id, patient_id, system, code, time_kind, time_start, content)
       SELECT $1, x.type, x.id || x.code, x.id, 's', x.code, 'onset', '2020-06-01', x.content
       FROM jsonb_to_recordset($2::jsonb) AS x(id text, type text, code text, content jsonb)`, [batch, JSON.stringify(records)]);
    await storeResources(db, { name: 'h', suffix: 'h' }, ids.map((id, i) => (
      { resourceType: 'Patient', id, gender: i < 30 ? 'female' : 'male', birthDate: '1950-01-01' })));

    const app = express();
    app.use((_req, res, next) => { res.locals.user = 'ann'; next(); });
    app.use(viewRouter(db));
    server = app.listen(0);
    const made = await fetch(`http://localhost:${server.address().port}/api/batches/${batch}/population/groups`, { method: 'POST' });
    assert.equal(made.status, 202);
    const { job } = await made.json();
    await runOne(db);
    const { result, total } = await getJob(db, job, 'ann');
    assert.equal(total, 2);
    assert.deepEqual(result.columns.sex, [{ name: 'female', patients: 30 }, { name: 'male', patients: 30 }]);
    assert.deepEqual(result.columns.age, [{ name: '65 and over', patients: 60 }]);
    // f is under 5 patients and n has a number, so only c is listed.
    assert.deepEqual(result.rows.map((r) => [r.kind, r.code, r.patients]), [['diagnosis', 'c', 30]]);
    assert.deepEqual(result.rows[0].sex, [
      { name: 'female', patients: 20, share: 20 / 30 }, { name: 'male', patients: 10, share: 10 / 30 }]);
    assert.deepEqual(result.rows[0].age, [{ name: '65 and over', patients: 30, share: 0.5 }]);
    assert.deepEqual(result.conditions.pairs, [[30]]);
    assert.deepEqual(result.conditions.years, { columns: ['2020'], rows: [[30]] });
  } finally {
    server?.close();
    await db.query(`DROP SCHEMA IF EXISTS ${schema} CASCADE`);
    await db.end();
  }
});
