const { pathToFileURL } = require('node:url');
const { test } = require('node:test');
const assert = require('node:assert/strict');
const pg = require('pg');
const { loadMigrations, migrate } = require('../../../db/migrate.js');
const { buildFixture } = require('../../../packages/core/fixture/syn001.js');
const { addBatch, getBatch } = require('../src/batches.js');
const { addJob, getJob } = require('../src/jobs.js');
const { runOne } = require('../src/runner.js');

const url = process.env.TEST_DATABASE_URL;
const skip = !url && !process.env.CI ? 'set TEST_DATABASE_URL to a throwaway database' : false;

test('import job stores the whole fixture, and nothing from a bad Bundle', { skip }, async () => {
  assert.ok(url, 'TEST_DATABASE_URL is not set');
  const db = new pg.Client({ connectionString: url });
  await db.connect();
  const schema = `import_test_${process.pid}_${Date.now()}`;
  try {
    await db.query(`CREATE SCHEMA ${schema}`);
    await db.query(`SET search_path TO ${schema}`);
    await migrate(db, await loadMigrations(pathToFileURL(`${__dirname}/`.concat('../../../db/migrations/'))));
    const run = async (bundle) => {
      const count = bundle.entry.length;
      const batch = await addBatch(db, 'ann', 'synthetic', count, bundle);
      const id = await addJob(db, 'ann', 'import', { batch, count });
      await runOne(db);
      const { rows } = await db.query('SELECT count(*)::int AS n FROM raw_resource WHERE batch_id = $1', [batch]);
      return { job: (await getJob(db, id, 'ann')), batch: (await getBatch(db, batch)), rows: rows[0].n };
    };
    const good = await run(buildFixture());
    assert.deepEqual([good.job.state, good.batch.state, good.rows, good.job.result.stored], ['done', 'complete', 246, 246]);
    const bad = buildFixture();
    bad.entry.push(bad.entry[0]);
    const refused = await run(bad);
    assert.deepEqual([refused.batch.state, refused.rows, refused.job.result.problems.length], ['rejected', 0, 1]);
  } finally {
    await db.query(`DROP SCHEMA IF EXISTS ${schema} CASCADE`);
    await db.end();
  }
});
