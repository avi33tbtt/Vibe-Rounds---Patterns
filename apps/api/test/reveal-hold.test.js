const { test } = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const pg = require('pg');
const { loadMigrations, migrate } = require('../../../db/migrate.js');
const { addJob, getJob } = require('../src/jobs.js');
const { hold, take, MOST_HELD } = require('../src/reveal-hold.js');
const { runOne } = require('../src/runner.js');

const url = process.env.TEST_DATABASE_URL;
const skip = !url && !process.env.CI ? 'set TEST_DATABASE_URL to a throwaway database' : false;

test('a held result is read once, by its own account, and the oldest goes first', () => {
  hold(1, 'ann', 'a');
  assert.equal(take(1, 'ben'), null);
  assert.equal(take('1', 'ann'), 'a');
  assert.equal(take(1, 'ann'), null);
  for (let i = 0; i <= MOST_HELD; i++) hold(`x${i}`, 'ann', i);
  assert.deepEqual([take('x0', 'ann'), take('x1', 'ann')], [null, 1]);
});

test('a reveal job stores the masked result only and holds the shown one', { skip }, async () => {
  assert.ok(url, 'TEST_DATABASE_URL is not set');
  const db = new pg.Client({ connectionString: url });
  await db.connect();
  const schema = `reveal_${process.pid}_${Date.now()}`;
  try {
    await db.query(`CREATE SCHEMA ${schema}`);
    await db.query(`SET search_path TO ${schema}`);
    await migrate(db, await loadMigrations(pathToFileURL(path.join(__dirname, '../../../db/migrations/'))));
    const kinds = { count: { total: () => 1, chunk: async () => 3, result: () => ({ patients: '<5' }), shown: (n) => ({ patients: n }) } };
    for (const reveal of [false, true]) {
      const id = await addJob(db, 'ann', 'count', { reveal });
      await runOne(db, kinds);
      assert.deepEqual((await getJob(db, id, 'ann')).result, { patients: '<5' });
      assert.deepEqual(take(id, 'ann'), reveal ? { patients: 3 } : null);
    }
  } finally {
    await db.query(`DROP SCHEMA IF EXISTS ${schema} CASCADE`);
    await db.end();
  }
});
