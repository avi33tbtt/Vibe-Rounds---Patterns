const { pathToFileURL } = require('node:url');
const { test } = require('node:test');
const assert = require('node:assert/strict');
const pg = require('pg');
const { loadMigrations, migrate } = require('../../../db/migrate.js');
const { readDemographics } = require('../src/elements.js');
const { storeResources } = require('../src/batches.js');

const url = process.env.TEST_DATABASE_URL;
const skip = !url && !process.env.CI ? 'set TEST_DATABASE_URL to a throwaway database' : false;

test('age and sex come from Patient resources; age is at the latest record; missing stays unknown (ND-13)', { skip }, async () => {
  assert.ok(url, 'TEST_DATABASE_URL is not set');
  const db = new pg.Client({ connectionString: url });
  await db.connect();
  const schema = `demographics_${process.pid}_${Date.now()}`;
  try {
    await db.query(`CREATE SCHEMA ${schema}`);
    await db.query(`SET search_path TO ${schema}`);
    await migrate(db, await loadMigrations(pathToFileURL(`${__dirname}/`.concat('../../../db/migrations/'))));
    const { rows: [{ id: batch }] } = await db.query(
      `INSERT INTO batch (name, suffix, owner, data_kind, resource_count) VALUES ('d', 'd', 'ann', 'synthetic', 1) RETURNING id`);
    const record = (patient, n, start, end = null) => db.query(
      `INSERT INTO element_record (batch_id, resource_type, resource_id, patient_id, system, code, time_kind, time_start, time_end)
       VALUES ($1, 'Condition', $2, $3, 's', '1', 'onset', $4, $5)`, [batch, `${patient}-${n}`, patient, start, end]);
    // a turns 40 between two records; b has no birth date; c has no Patient resource; d has no day-dated record.
    await record('a', 1, '2019-01-01');
    await record('a', 2, '2019-03-01', '2020-06-15');
    await record('a', 3, '2021');
    await record('b', 1, '2020-01-01');
    await record('c', 1, '2020-01-01');
    await record('d', 1, '2020');

    // No patient table yet: everyone is unknown.
    assert.deepEqual((await readDemographics(db, batch, ['a'])).get('a'), { sex: 'unknown', age: null, ageBand: 'unknown' });

    await storeResources(db, { name: 'd', suffix: 'd' }, [
      { resourceType: 'Patient', id: 'a', gender: 'female', birthDate: '1980-06-15' },
      { resourceType: 'Patient', id: 'b', gender: 'male' },
      { resourceType: 'Patient', id: 'd', gender: 'other', birthDate: '1950-01-01' },
    ]);
    const found = await readDemographics(db, batch, ['a', 'b', 'c', 'd']);
    assert.deepEqual([...found], [
      ['a', { sex: 'female', age: 40, ageBand: '40 to 64' }],
      ['b', { sex: 'male', age: null, ageBand: 'unknown' }],
      ['c', { sex: 'unknown', age: null, ageBand: 'unknown' }],
      ['d', { sex: 'other', age: null, ageBand: 'unknown' }],
    ]);
  } finally {
    await db.query(`DROP SCHEMA IF EXISTS ${schema} CASCADE`);
    await db.end();
  }
});
