const { pathToFileURL } = require('node:url');
const { test } = require('node:test');
const assert = require('node:assert/strict');
const pg = require('pg');
const { loadMigrations, migrate } = require('./migrate.js');

const url = process.env.TEST_DATABASE_URL;
// CI must never pass just because this test was skipped.
const skip = !url && !process.env.CI ? 'set TEST_DATABASE_URL to a throwaway database' : false;

test('all migrations apply to an empty schema, then nothing changes', { skip }, async () => {
  assert.ok(url, 'TEST_DATABASE_URL is not set');
  const client = new pg.Client({ connectionString: url });
  await client.connect();
  const schema = `migrate_test_${process.pid}_${Date.now()}`; // only this schema is written and dropped
  try {
    await client.query(`CREATE SCHEMA ${schema}`);
    await client.query(`SET search_path TO ${schema}`);
    const files = await loadMigrations(pathToFileURL(`${__dirname}/`.concat('./migrations/')));
    assert.deepEqual(await migrate(client, files), files.map((f) => f.name));
    assert.deepEqual(await migrate(client, files), []);
    const { rows } = await client.query('SELECT count(*)::int AS n FROM schema_migrations');
    assert.equal(rows[0].n, files.length);
  } finally {
    await client.query(`DROP SCHEMA IF EXISTS ${schema} CASCADE`);
    await client.end();
  }
});
