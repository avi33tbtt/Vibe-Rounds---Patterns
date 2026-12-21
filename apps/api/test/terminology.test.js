const { pathToFileURL } = require('node:url');
const { test } = require('node:test');
const assert = require('node:assert/strict');
const pg = require('pg');
const { loadMigrations, migrate } = require('../../../db/migrate.js');
const { displayName, loadConcepts } = require('../src/terminology.js');

const url = process.env.TEST_DATABASE_URL;
const skip = !url && !process.env.CI ? 'set TEST_DATABASE_URL to a throwaway database' : false;

test('codes load, reload replaces the name, a bad row loads nothing', { skip }, async () => {
  assert.ok(url, 'TEST_DATABASE_URL is not set');
  const db = new pg.Client({ connectionString: url });
  await db.connect();
  const schema = `term_test_${process.pid}_${Date.now()}`;
  try {
    await db.query(`CREATE SCHEMA ${schema}`);
    await db.query(`SET search_path TO ${schema}`);
    await migrate(db, await loadMigrations(pathToFileURL(`${__dirname}/`.concat('../../../db/migrations/'))));
    const one = { system: 'test-system', code: '1', display: 'Placeholder A' };
    await loadConcepts(db, [one]);
    await loadConcepts(db, [{ ...one, display: 'Placeholder B' }]);
    assert.equal(await displayName(db, 'test-system', '1'), 'Placeholder B');
    await assert.rejects(loadConcepts(db, [{ ...one, code: '2' }, { ...one, code: '3', display: ' ' }]));
    assert.equal(await displayName(db, 'test-system', '2'), null);
  } finally {
    await db.query(`DROP SCHEMA IF EXISTS ${schema} CASCADE`);
    await db.end();
  }
});
