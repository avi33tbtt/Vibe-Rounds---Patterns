const { buildFixture } = require('../../../packages/core/fixture/syn001.js');
const { pathToFileURL } = require('node:url');
const { test } = require('node:test');
const assert = require('node:assert/strict');
const pg = require('pg');
const { loadMigrations, migrate } = require('../../../db/migrate.js');
const { addBatch, completeBatch, getBatch, storeResources, tablesExist } = require('../src/batches.js');
const { normalise } = require('../../../packages/core/import/normalise.js');

const url = process.env.TEST_DATABASE_URL;
const skip = !url && !process.env.CI ? 'set TEST_DATABASE_URL to a throwaway database' : false;

test('batch store: synthetic attestation only, shared per-batch tables filled, stored once', { skip }, async () => {
  assert.ok(url, 'TEST_DATABASE_URL is not set');
  const db = new pg.Client({ connectionString: url });
  await db.connect();
  const schema = `batch_test_${process.pid}_${Date.now()}`;
  try {
    await db.query(`CREATE SCHEMA ${schema}`);
    await db.query(`SET search_path TO ${schema}`);
    await migrate(db, await loadMigrations(pathToFileURL(`${__dirname}/`.concat('../../../db/migrations/'))));
    const { resources } = normalise(buildFixture());
    await assert.rejects(addBatch(db, 'ann', 'real', 'Demo 1', 246), /data_kind/);
    const id = await addBatch(db, 'ann', 'synthetic', 'Demo 1', 246);
    assert.equal(await tablesExist(db, 'demo_1'), false);
    await storeResources(db, await getBatch(db, id), resources);
    await storeResources(db, await getBatch(db, id), resources); // again changes nothing
    await completeBatch(db, id);
    assert.equal(await tablesExist(db, 'demo_1'), true);
    const count = async (t) => (await db.query(`SELECT count(*)::int AS n FROM fhir_${t}_demo_1`)).rows[0].n;
    for (const t of ['coverage', 'eob', 'organization', 'allergy']) assert.equal(await count(t), 0);
    const counts = [];
    for (const t of ['patient', 'diagnosis', 'medication', 'procedure', 'observation', 'immunization', 'encounter']) {
      counts.push(await count(t));
    }
    assert.deepEqual(counts, [1, 9, 7, 12, 215, 2, 0]);
    const { rows } = await db.query(
      "SELECT patient_id, code, code_system, onset_date::text, ingestion_batch_id FROM fhir_diagnosis_demo_1 WHERE fhir_resource_id = 'A-1'");
    assert.deepEqual(rows[0], { patient_id: 'SYN-001', code: '59621000', code_system: 'http://snomed.info/sct',
      onset_date: '2020-03-10', ingestion_batch_id: 'Demo 1' });
    const batch = await getBatch(db, id);
    assert.deepEqual([batch.state, batch.upload], ['complete', null]);
  } finally {
    await db.query(`DROP SCHEMA IF EXISTS ${schema} CASCADE`);
    await db.end();
  }
});
