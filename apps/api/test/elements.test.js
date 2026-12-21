const { test } = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const pg = require('pg');
const { loadMigrations, migrate } = require('../../../db/migrate.js');
const { buildFixture } = require('../../../packages/core/fixture/syn001.js');
const { DEFAULT_DIAGNOSIS_CLASSES } = require('../../../packages/core/elements/classify.js');
const { addBatch } = require('../src/batches.js');
const { countBatch, readElements } = require('../src/elements.js');
const { addJob } = require('../src/jobs.js');
const { runOne } = require('../src/runner.js');

const url = process.env.TEST_DATABASE_URL;
const skip = !url && !process.env.CI ? 'set TEST_DATABASE_URL to a throwaway database' : false;

test('import builds one element record per record, time kinds apart', { skip }, async () => {
  assert.ok(url, 'TEST_DATABASE_URL is not set');
  const db = new pg.Client({ connectionString: url });
  await db.connect();
  const schema = `element_test_${process.pid}_${Date.now()}`;
  try {
    await db.query(`CREATE SCHEMA ${schema}`);
    await db.query(`SET search_path TO ${schema}`);
    await migrate(db, await loadMigrations(pathToFileURL(path.join(__dirname, '../../../db/migrations/'))));
    const batch = await addBatch(db, 'ann', 'synthetic', 'demo', 246, buildFixture());
    await addJob(db, 'ann', 'import', { batch, count: 246 });
    await runOne(db);
    const { rows } = await db.query(
      `SELECT count(*)::int AS records, count(DISTINCT (system, code)) FILTER (WHERE code IS NOT NULL)::int AS elements,
              count(*) FILTER (WHERE code IS NULL)::int AS unidentified FROM element_record`);
    assert.deepEqual(rows[0], { records: 245, elements: 21, unidentified: 1 });
    const kinds = await db.query(
      'SELECT DISTINCT resource_type, time_kind FROM element_record ORDER BY 1');
    assert.deepEqual(kinds.rows.map((r) => `${r.resource_type}:${r.time_kind}`),
      ['Condition:onset', 'Immunization:effective', 'MedicationRequest:recorded', 'Observation:effective', 'Procedure:effective']);
    // 21 elements; the default diagnosis view is 3 of them (R1).
    assert.equal((await readElements(db, batch)).length, 21);
    // Every count comes from one source and agrees (R4). Part F is one data point with 2 copies.
    const totals = await countBatch(db, batch);
    assert.deepEqual(totals, { records: 245, dataPoints: 244, patients: 1, elements: 21 });
    const listed = await readElements(db, batch);
    const sum = (word) => listed.reduce((n, e) => n + e[word], 0);
    // The one record outside the element list is the unidentified one.
    assert.deepEqual([sum('records') + 1, sum('dataPoints') + 1], [totals.records, totals.dataPoints]);
    const lisinopril = listed.find((e) => e.code === '314076');
    assert.deepEqual([lisinopril.records, lisinopril.dataPoints, lisinopril.patients], [3, 2, 1]);
    await db.query('CREATE TABLE snomed_concept (code text, display text, source text)');
    await db.query("INSERT INTO snomed_concept VALUES ('59621000', 'Placeholder shared', 't')");
    const view = await readElements(db, batch, { classes: DEFAULT_DIAGNOSIS_CLASSES });
    assert.deepEqual(view.map((e) => [e.code, e.meaning]),
      [['271737000', null], ['59621000', 'Placeholder shared'], ['72892002', null]]);
  } finally {
    await db.query(`DROP SCHEMA IF EXISTS ${schema} CASCADE`);
    await db.end();
  }
});
