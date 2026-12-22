const { pathToFileURL } = require('node:url');
const { test } = require('node:test');
const assert = require('node:assert/strict');
const pg = require('pg');
const express = require('express');
const { loadMigrations, migrate } = require('../../../db/migrate.js');
const { getJob } = require('../src/jobs.js');
const { runOne } = require('../src/runner.js');
const { storeResources } = require('../src/batches.js');
const { cleanFilter } = require('../src/population-filter.js');
const { viewRouter } = require('../src/view-routes.js');

const url = process.env.TEST_DATABASE_URL;
const skip = !url && !process.env.CI ? 'set TEST_DATABASE_URL to a throwaway database' : false;

test('filter: only the known fields are kept, anything else is refused', () => {
  assert.deepEqual(cleanFilter({ by: 'sex', value: 'male', extra: 1 }), { by: 'sex', value: 'male' });
  assert.equal(cleanFilter(undefined), null);
  for (const bad of [{ by: 'sex', value: 'x' }, { by: 'year', value: '20' }, { by: 'element', code: 1 }, { by: 'constructor' }]) {
    assert.throws(() => cleanFilter(bad));
  }
});

test('filter: counts follow it, and a group that gives a small one away is refused (ND-2)', { skip }, async () => {
  const db = new pg.Client({ connectionString: url });
  await db.connect();
  const schema = `filter_${process.pid}_${Date.now()}`;
  let server;
  try {
    await db.query(`CREATE SCHEMA ${schema}`);
    await db.query(`SET search_path TO ${schema}`);
    await migrate(db, await loadMigrations(pathToFileURL(`${__dirname}/`.concat('../../../db/migrations/'))));
    const { rows: [{ id: batch }] } = await db.query(
      `INSERT INTO batch (name, suffix, owner, data_kind, resource_count, state)
       VALUES ('f', 'f', 'ann', 'synthetic', 1, 'complete') RETURNING id`);
    // 60 patients with condition 1 in 2020; the first 30 also have condition 2 in 2021.
    const ids = Array.from({ length: 60 }, (_, i) => `p${String(i).padStart(2, '0')}`);
    const insert = (code, year, some) => db.query(
      `INSERT INTO element_record (batch_id, resource_type, resource_id, patient_id, system, code, time_kind, time_start)
       SELECT $1, 'Condition', $2 || id, id, 's', $2, 'onset', $3 FROM unnest($4::text[]) AS id`,
      [batch, code, `${year}-06-01`, some]);
    await insert('1', 2020, ids);
    await insert('2', 2021, ids.slice(0, 30));
    // 40 female, 18 male, 2 other.
    await storeResources(db, { name: 'f', suffix: 'f' }, ids.map((id, i) => ({
      resourceType: 'Patient', id, gender: i < 40 ? 'female' : i < 58 ? 'male' : 'other', birthDate: '1970-01-01' })));

    const app = express();
    app.use((_req, res, next) => { res.locals.user = 'ann'; next(); });
    app.use(viewRouter(db));
    server = app.listen(0);
    const post = (path, filter) => fetch(`http://localhost:${server.address().port}/api/batches/${batch}/${path}`,
      { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ filter }) });
    const run = async (path, filter) => {
      const made = await post(path, filter);
      assert.equal(made.status, 202);
      const { job } = await made.json();
      await runOne(db);
      return (await getJob(db, job, 'ann')).result;
    };
    const second = { by: 'element', system: 's', code: '2' };
    for (const filter of [second, { by: 'year', value: '2021' }]) {
      assert.equal((await run('population/overview', filter)).patients, 30);
      assert.equal((await run('population/coverage', filter)).patients, 30);
    }
    const tables = await (await post('population/conditions-treatments', second)).json();
    assert.deepEqual(tables.conditions.flatMap((g) => g.elements.map((e) => e.patients)), [30, 30]);
    for (const name of ['groups', 'burden', 'labs', 'treatment-pairs']) assert.ok(await run(`population/${name}`, second));
    assert.ok(await run('encounters', second));
    assert.ok(await run('medication-journey', second));
    // Female would leave male and other to be worked out: 2 is too few.
    assert.equal((await post('population/overview', { by: 'sex', value: 'other' })).status, 400);
    assert.equal((await post('population/overview', { by: 'year', value: '1999' })).status, 400);
  } finally {
    server?.close();
    await db.query(`DROP SCHEMA IF EXISTS ${schema} CASCADE`);
    await db.end();
  }
});
