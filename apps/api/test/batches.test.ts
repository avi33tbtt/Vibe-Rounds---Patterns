import { test } from 'node:test';
import assert from 'node:assert/strict';
import pg from 'pg';
import { loadMigrations, migrate } from '../../../db/migrate.ts';
import { addBatch, endBatch, getBatch, storeEntries } from '../src/batches.ts';

const url = process.env.TEST_DATABASE_URL;
const skip = !url && !process.env.CI ? 'set TEST_DATABASE_URL to a throwaway database' : false;

test('batch store: synthetic attestation only, raw rows stored once, upload cleared', { skip }, async () => {
  assert.ok(url, 'TEST_DATABASE_URL is not set');
  const db = new pg.Client({ connectionString: url });
  await db.connect();
  const schema = `batch_test_${process.pid}_${Date.now()}`;
  try {
    await db.query(`CREATE SCHEMA ${schema}`);
    await db.query(`SET search_path TO ${schema}`);
    await migrate(db, await loadMigrations(new URL('../../../db/migrations/', import.meta.url)));
    const upload = { entry: ['a', 'b', 'c'].map((id) => ({ resource: { resourceType: 'Patient', id } })) };
    await assert.rejects(addBatch(db, 'ann', 'real', 3, upload), /data_kind/);
    const id = await addBatch(db, 'ann', 'synthetic', 3, upload);
    await storeEntries(db, id, 0, 2);
    await storeEntries(db, id, 0, 2);
    await storeEntries(db, id, 2, 2);
    const { rows } = await db.query('SELECT resource_id FROM raw_resource ORDER BY 1');
    assert.deepEqual(rows.map((r) => r.resource_id), ['a', 'b', 'c']);
    await endBatch(db, id, 'complete');
    const batch = (await getBatch(db, id))!;
    assert.deepEqual([batch.state, batch.upload], ['complete', null]);
  } finally {
    await db.query(`DROP SCHEMA IF EXISTS ${schema} CASCADE`);
    await db.end();
  }
});
