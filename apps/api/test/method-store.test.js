const { test } = require('node:test');
const assert = require('node:assert/strict');
const process = require('node:process');
const { pathToFileURL } = require('node:url');
const pg = require('pg');
const { loadMigrations, migrate } = require('../../../db/migrate.js');
const { saveRun, listRuns } = require('../src/method-store.js');

const url = process.env.TEST_DATABASE_URL;
const skip = !url && !process.env.CI ? 'set TEST_DATABASE_URL to a throwaway database' : false;

test('a method run is saved once, read by its owner only and removed with its batch', { skip }, async () => {
  assert.ok(url, 'TEST_DATABASE_URL is not set');
  const db = new pg.Client({ connectionString: url });
  await db.connect();
  const schema = `method_store_test_${process.pid}_${Date.now()}`;
  try {
    await db.query(`CREATE SCHEMA ${schema}`);
    await db.query(`SET search_path TO ${schema}`);
    await migrate(db, await loadMigrations(pathToFileURL(`${__dirname}/`.concat('../../../db/migrations/'))));
    const { rows: [{ id }] } = await db.query(
      "INSERT INTO batch (name, suffix, owner, data_kind, resource_count) VALUES ('m', 'm', 'me', 'synthetic', 1) RETURNING id");
    const run = { owner: 'me', batch: id, job: 1, method: 'x', version: 1, settings: { least: 5 }, seed: 3, result: { n: 1 } };
    await saveRun(db, run);
    await saveRun(db, { ...run, result: { n: 2 } });
    const runs = await listRuns(db, id, 'me', 'x');
    assert.deepEqual(runs.map((r) => [r.version, r.settings, r.result]), [[1, { least: 5 }, { n: 1 }]]);
    assert.deepEqual(await listRuns(db, id, 'other', 'x'), []);
    await db.query('DELETE FROM batch WHERE id = $1', [id]);
    assert.deepEqual(await listRuns(db, id, 'me', 'x'), []);
  } finally {
    await db.query(`DROP SCHEMA ${schema} CASCADE`);
    await db.end();
  }
});
