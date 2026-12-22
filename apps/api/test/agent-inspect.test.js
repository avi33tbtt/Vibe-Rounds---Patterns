const { pathToFileURL } = require('node:url');
const { test } = require('node:test');
const assert = require('node:assert/strict');
const pg = require('pg');
const { loadMigrations, migrate } = require('../../../db/migrate.js');
const { storeResources } = require('../src/batches.js');
const { createRun } = require('../src/agent-run.js');
const { inspectStep } = require('../src/agent-inspect.js');

const url = process.env.TEST_DATABASE_URL;
const skip = !url && !process.env.CI ? 'set TEST_DATABASE_URL to a throwaway database' : false;

test('agent inspection: population, coverage, elements and quality, with no id and no count under 5', { skip }, async () => {
  const db = new pg.Client({ connectionString: url });
  await db.connect();
  const schema = `agentlook_${process.pid}_${Date.now()}`;
  try {
    await db.query(`CREATE SCHEMA ${schema}`);
    await db.query(`SET search_path TO ${schema}`);
    await migrate(db, await loadMigrations(pathToFileURL(`${__dirname}/`.concat('../../../db/migrations/'))));
    const { rows: [{ id: batch }] } = await db.query(
      `INSERT INTO batch (name, suffix, owner, data_kind, resource_count, state)
       VALUES ('i', 'i', 'ann', 'synthetic', 1, 'complete') RETURNING id`);
    // 70 patients, over two chunks: 60 have condition 1, 3 have condition 2 with no date.
    const ids = Array.from({ length: 70 }, (_, i) => `patient-${String(i).padStart(2, '0')}`);
    await db.query(`INSERT INTO concept (system, code, display) VALUES ('s', '1', 'One'), ('s', '2', 'Rare')`);
    const insert = (code, day, some) => db.query(
      `INSERT INTO element_record (batch_id, resource_type, resource_id, patient_id, system, code, time_kind, time_start)
       SELECT $1, 'Condition', $2 || id, id, 's', $2, 'onset', $3 FROM unnest($4::text[]) AS id`, [batch, code, day, some]);
    await insert('1', '2020-05-17', ids.slice(0, 60));
    await insert('2', null, ids.slice(60, 63));
    await insert('3', '2021-05-17', ids.slice(5));
    await storeResources(db, { name: 'i', suffix: 'i' }, ids.map((id) => ({ resourceType: 'Patient', id, gender: 'female' })));

    const run = await createRun(db, 'ann', batch, 'Look');
    const step = await inspectStep(db, { id: run.id, owner: 'ann', batch });
    assert.deepEqual([step.operation, step.outcome, step.calls], ['inspect', 'done', 0]);
    const { population, elements, quality } = step.view;
    assert.equal(population.patients, 70);
    assert.ok(population.coverage.length);
    assert.deepEqual(elements.map((e) => [e.code, e.name, e.patients]), [['3', null, 65], ['1', 'One', 60]]);
    assert.deepEqual(quality.types[0].missingDate, { records: null, patients: '<5' });
    assert.doesNotMatch(JSON.stringify(step.view), /patient-|Rare|05-17/);
    const { rows: [{ n }] } = await db.query('SELECT count(*)::int AS n FROM research_run');
    assert.equal(n, 0);
  } finally {
    await db.query(`DROP SCHEMA IF EXISTS ${schema} CASCADE`);
    await db.end();
  }
});
