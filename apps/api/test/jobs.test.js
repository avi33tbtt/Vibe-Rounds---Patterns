const { pathToFileURL } = require('node:url');
const { test } = require('node:test');
const assert = require('node:assert/strict');
const pg = require('pg');
const { loadMigrations, migrate } = require('../../../db/migrate.js');
const { addJob, cancelJob, claimJob, failJob, finishJob, getJob, setProgress, stopJob } = require('../src/jobs.js');

const url = process.env.TEST_DATABASE_URL;
const skip = !url && !process.env.CI ? 'set TEST_DATABASE_URL to a throwaway database' : false;

test('job queue: claim once, progress, cancel, finish, fail, owner only', { skip }, async () => {
  assert.ok(url, 'TEST_DATABASE_URL is not set');
  const schema = `job_test_${process.pid}_${Date.now()}`;
  const connect = async () => {
    const c = new pg.Client({ connectionString: url });
    await c.connect();
    await c.query(`SET search_path TO ${schema}`);
    return c;
  };
  const db = await connect();
  const second = await connect();
  try {
    await db.query(`CREATE SCHEMA ${schema}`);
    await migrate(db, await loadMigrations(pathToFileURL(`${__dirname}/`.concat('../../../db/migrations/'))));

    const a = await addJob(db, 'ann', 'count', { n: 3 });
    const b = await addJob(db, 'ann', 'count');
    const c = await addJob(db, 'ann', 'count');
    const [first, other] = await Promise.all([claimJob(db), claimJob(second)]);
    assert.deepEqual([first.id, other.id].sort(), [a, b].sort());

    assert.equal(await setProgress(db, first, 1, 3), 'go');
    assert.equal(await getJob(db, first.id, 'bob'), null);
    assert.equal(await cancelJob(db, first.id, 'bob'), false);
    assert.equal(await cancelJob(db, first.id, 'ann'), true);
    assert.equal(await setProgress(db, first, 2, 3), 'cancel');
    assert.equal(await stopJob(db, first), true);
    assert.equal(await finishJob(db, first, {}), false); // already over

    assert.equal(await setProgress(db, { id: other.id, attempt: other.attempt - 1 }, 1, 3), 'lost');
    assert.equal(await failJob(db, other, 'broke'), true);
    assert.equal((await getJob(db, other.id, 'ann')).error, 'broke');

    assert.equal(await cancelJob(db, c, 'ann'), true); // still queued: over at once
    assert.equal(await claimJob(db), null);
    const d = await addJob(db, 'ann', 'count');
    assert.equal(await finishJob(db, (await claimJob(db)), { n: 3 }), true);
    const done = (await getJob(db, d, 'ann'));
    assert.deepEqual([done.state, done.result], ['done', { n: 3 }]);
  } finally {
    await db.query(`DROP SCHEMA IF EXISTS ${schema} CASCADE`);
    await db.end();
    await second.end();
  }
});
