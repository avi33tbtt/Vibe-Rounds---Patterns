const { pathToFileURL } = require('node:url');
const { test } = require('node:test');
const assert = require('node:assert/strict');
const pg = require('pg');
const { loadMigrations, migrate } = require('../../../db/migrate.js');
const { buildFixture } = require('../../../packages/core/fixture/syn001.js');
const { addBatch, addPart, getBatch } = require('../src/batches.js');
const { addJob, getJob } = require('../src/jobs.js');
const { runOne } = require('../src/runner.js');
const { normalise } = require('../../../packages/core/import/normalise.js');

const url = process.env.TEST_DATABASE_URL;
const skip = !url && !process.env.CI ? 'set TEST_DATABASE_URL to a throwaway database' : false;

test('import job stores every uploaded file, and reused ids never overwrite', { skip }, async () => {
  assert.ok(url, 'TEST_DATABASE_URL is not set');
  const db = new pg.Client({ connectionString: url });
  await db.connect();
  const schema = `import_test_${process.pid}_${Date.now()}`;
  try {
    await db.query(`CREATE SCHEMA ${schema}`);
    await db.query(`SET search_path TO ${schema}`);
    await migrate(db, await loadMigrations(pathToFileURL(`${__dirname}/`.concat('../../../db/migrations/'))));
    const load = async (name, ...files) => {
      const batch = await addBatch(db, 'ann', 'synthetic', name, 1);
      const saved = [];
      for (const file of files) saved.push(await addPart(db, batch, file.map((r) => ({ ...r, digest: JSON.stringify(r) }))));
      const parts = saved.filter(Boolean).length;
      const id = await addJob(db, 'ann', 'import', { batch, parts, count: 1 });
      await runOne(db);
      return { saved, job: await getJob(db, id, 'ann'), batch: await getBatch(db, batch) };
    };
    const rows = async (table) => (await db.query(`SELECT count(*)::int AS n FROM ${table}`)).rows[0].n;

    const good = await load('good', normalise(buildFixture()).resources);
    assert.deepEqual([good.job.state, good.batch.state, await rows('fhir_observation_good')], ['done', 'complete', 215]);
    assert.equal(await rows('upload_part'), 0);

    // Two files that reuse a record id keep both records. A reused patient id with other data is refused.
    const patient = (id, gender) => ({ resourceType: 'Patient', id, gender });
    const condition = (who) => ({ resourceType: 'Condition', id: 'c1', subject: { reference: `Patient/${who}` }, onsetDateTime: '2020-02-30' });
    const two = await load('two', [patient('a'), condition('a')], [patient('b'), condition('b')], [patient('a', 'male')]);
    assert.deepEqual([two.saved, two.batch.state], [[true, true, false], 'complete']);
    assert.equal(await rows('fhir_diagnosis_two'), 2);
    assert.equal(await rows(`element_record WHERE batch_id = ${two.batch.id}`), 2);
  } finally {
    await db.query(`DROP SCHEMA IF EXISTS ${schema} CASCADE`);
    await db.end();
  }
});
