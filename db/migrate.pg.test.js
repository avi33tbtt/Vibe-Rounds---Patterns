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

test('evidence_run keeps one pattern version and batch, and is append only (ND-11, ND-18)', { skip }, async () => {
  assert.ok(url, 'TEST_DATABASE_URL is not set');
  const client = new pg.Client({ connectionString: url });
  await client.connect();
  const schema = `evidence_test_${process.pid}_${Date.now()}`;
  try {
    await client.query(`CREATE SCHEMA ${schema}`);
    await client.query(`SET search_path TO ${schema}`);
    await migrate(client, await loadMigrations(pathToFileURL(`${__dirname}/`.concat('./migrations/'))));
    const { rows: [batch] } = await client.query(
      `INSERT INTO batch (name, suffix, owner, data_kind, resource_count) VALUES ('b', 'evidence_t', 'me', 'synthetic', 1) RETURNING id`);
    const { rows: [pattern] } = await client.query(`INSERT INTO pattern (owner, name) VALUES ('me', 'p') RETURNING id`);
    await client.query(`INSERT INTO pattern_version (pattern_id, version, definition, hash) VALUES ($1, 1, '{}', 'h')`, [pattern.id]);
    const add = (version, batchId = batch.id, owner = 'me') => client.query(
      `INSERT INTO evidence_run (owner, pattern_id, version, batch_id, result) VALUES ($4, $1, $2, $3, '{}')`,
      [pattern.id, version, batchId, owner]);
    await add(1);
    await assert.rejects(add(2), /foreign key/); // no such version
    await assert.rejects(add(1, 999999), /foreign key/); // no such batch
    await assert.rejects(add(1, batch.id, ' '), /check constraint/);
    await assert.rejects(client.query('UPDATE evidence_run SET result = result'), /append only/);
    await assert.rejects(client.query('DELETE FROM evidence_run'), /append only/);
    await assert.rejects(client.query('TRUNCATE evidence_run CASCADE'), /append only/);
    assert.equal((await client.query('SELECT count(*)::int AS n FROM evidence_run')).rows[0].n, 1);
  } finally {
    await client.query(`DROP SCHEMA IF EXISTS ${schema} CASCADE`);
    await client.end();
  }
});
