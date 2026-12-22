// Exit check of phase P15 (row P15.10): the Population views give the same counts, filtered and unfiltered.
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

const url = process.env.TEST_DATABASE_URL;
const skip = !url && !process.env.CI ? 'set TEST_DATABASE_URL to a throwaway database' : false;

test('P15 exit: every view counts the same patients, and the two sexes add up to the whole', { skip }, async () => {
  const db = new pg.Client({ connectionString: url });
  await db.connect();
  const schema = `p15exit_${process.pid}_${Date.now()}`;
  let server;
  try {
    await db.query(`CREATE SCHEMA ${schema}`);
    await db.query(`SET search_path TO ${schema}`);
    await migrate(db, await loadMigrations(pathToFileURL(`${__dirname}/`.concat('../../../db/migrations/'))));
    const { rows: [{ id: batch }] } = await db.query(
      `INSERT INTO batch (name, suffix, owner, data_kind, resource_count, state)
       VALUES ('x', 'x', 'ann', 'synthetic', 1, 'complete') RETURNING id`);
    // 70 patients, over two chunks, 35 of each sex; 40 have condition 1, 35 a lab.
    const ids = Array.from({ length: 70 }, (_, i) => `p${String(i).padStart(2, '0')}`);
    const insert = (type, code, some, content = null) => db.query(
      `INSERT INTO element_record (batch_id, resource_type, resource_id, patient_id, system, code, time_kind, time_start, content)
       SELECT $1, $2, $3 || id, id, 's', $3, 'onset', '2020-06-01', $5 FROM unnest($4::text[]) AS id`,
      [batch, type, code, some, content]);
    await insert('Condition', '1', ids.slice(0, 40));
    await insert('Condition', '2', ids.slice(20));
    await insert('Observation', 'lab', ids.slice(0, 35), '{"valueQuantity":{"value":1,"unit":"u"}}');
    await storeResources(db, { name: 'x', suffix: 'x' }, ids.map((id, i) => ({
      resourceType: 'Patient', id, gender: i % 2 ? 'female' : 'male', birthDate: '1970-01-01' })));

    const app = express();
    app.use((_req, res, next) => { res.locals.user = 'ann'; next(); });
    app.use(viewRouter(db));
    server = app.listen(0);
    const post = async (path, body) => (await fetch(`http://localhost:${server.address().port}/api/batches/${batch}/${path}`,
      { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) })).json();
    const run = async (name, body = {}) => {
      const { job } = await post(`population/${name}`, body);
      await runOne(db);
      return (await getJob(db, job, 'ann')).result;
    };
    // The patients with condition 1, as each view counts them.
    const counts = async (filter) => {
      const overview = await run('overview', { filter });
      const coverage = await run('coverage', { filter });
      const burden = await run('burden', { filter });
      const groups = await run('groups', { filter });
      const [lab] = (await run('labs', { filter })).tests;
      const tables = await post('population/conditions-treatments', { filter });
      const detail = await run('element', { filter, system: 's', code: '1' });
      const one = tables.conditions.flatMap((g) => g.elements).find((e) => e.code === '1').patients;
      assert.equal(coverage.patients, overview.patients);
      assert.equal(burden.perPatient.reduce((n, r) => n + r.patients, 0), overview.patients);
      assert.equal(groups.rows.find((r) => r.code === '1').patients, one);
      assert.equal(detail.patients, one);
      return { patients: overview.patients, one, lab: lab.patients };
    };
    const whole = await counts(null);
    assert.deepEqual(whole, { patients: 70, one: 40, lab: 35 });
    const female = await counts({ by: 'sex', value: 'female' });
    const male = await counts({ by: 'sex', value: 'male' });
    for (const key of ['patients', 'one', 'lab']) assert.equal(female[key], whole[key] - male[key]);
    assert.deepEqual(await counts({ by: 'year', value: '2020' }), whole);
  } finally {
    server?.close();
    await db.query(`DROP SCHEMA IF EXISTS ${schema} CASCADE`);
    await db.end();
  }
});
