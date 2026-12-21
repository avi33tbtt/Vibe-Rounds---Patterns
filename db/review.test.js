const { test } = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const pg = require('pg');
const { loadMigrations, migrate } = require('./migrate.js');

const url = process.env.TEST_DATABASE_URL;
const skip = !url && !process.env.CI ? 'set TEST_DATABASE_URL to a throwaway database' : false;

test('reviews: tied to a run of the same version, three statuses, never changed (ND-3, ND-4)', { skip }, async () => {
  assert.ok(url, 'TEST_DATABASE_URL is not set');
  const db = new pg.Client({ connectionString: url });
  await db.connect();
  const schema = `review_${process.pid}_${Date.now()}`;
  try {
    await db.query(`CREATE SCHEMA ${schema}`);
    await db.query(`SET search_path TO ${schema}`);
    await migrate(db, await loadMigrations(pathToFileURL(path.join(__dirname, 'migrations/'))));
    await db.query("INSERT INTO batch (name, suffix, owner, data_kind, resource_count) VALUES ('b', 'b', 'ann', 'synthetic', 1)");
    await db.query("INSERT INTO pattern (owner, name) VALUES ('ann', 'p')");
    await db.query("INSERT INTO pattern_version (pattern_id, version, definition, hash) VALUES (1, 1, '{}', 'a'), (1, 2, '{}', 'b')");
    await db.query("INSERT INTO evidence_run (owner, pattern_id, version, batch_id, result) VALUES ('ann', 1, 1, 1, '{}')");
    const add = (version, human) => db.query(
      "INSERT INTO review (pattern_id, version, run_id, reviewer, statistical, human) VALUES (1, $1, 1, 'ben', 'computed', $2) RETURNING ai_assessment",
      [version, human]);
    assert.equal((await add(1, 'verified')).rows[0].ai_assessment, 'none');
    await assert.rejects(add(2, 'verified'), /foreign key/); // that run tested version 1
    await assert.rejects(add(1, 'confirmed'), /check constraint/);
    await assert.rejects(db.query("UPDATE review SET human = 'rejected'"), /append only/);
    await assert.rejects(db.query('DELETE FROM review'), /append only/);
    await assert.rejects(db.query('TRUNCATE review'), /append only/);
  } finally {
    await db.query(`DROP SCHEMA IF EXISTS ${schema} CASCADE`);
    await db.end();
  }
});
