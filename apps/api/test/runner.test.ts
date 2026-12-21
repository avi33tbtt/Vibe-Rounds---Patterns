import { test } from 'node:test';
import assert from 'node:assert/strict';
import pg from 'pg';
import { loadMigrations, migrate } from '../../../db/migrate.ts';
import { addJob, cancelJob, claimJob, getJob } from '../src/jobs.ts';
import { runOne, testJob, type Handler } from '../src/runner.ts';

const url = process.env.TEST_DATABASE_URL;
const skip = !url && !process.env.CI ? 'set TEST_DATABASE_URL to a throwaway database' : false;

test('runner: finishes, cancels between chunks, hides errors, recovers stale jobs', { skip }, async () => {
  assert.ok(url, 'TEST_DATABASE_URL is not set');
  const db = new pg.Client({ connectionString: url });
  await db.connect();
  const schema = `runner_test_${process.pid}_${Date.now()}`;
  try {
    await db.query(`CREATE SCHEMA ${schema}`);
    await db.query(`SET search_path TO ${schema}`);
    await migrate(db, await loadMigrations(new URL('../../../db/migrations/', import.meta.url)));
    const add = (kind: string, params = {}) => addJob(db, 'ann', kind, params);
    const get = async (id: string) => (await getJob(db, id, 'ann'))!;

    assert.equal(await runOne(db), false);
    const ok = await add('test', { chunks: 3 });
    await runOne(db);
    let job = await get(ok);
    assert.deepEqual([job.state, job.progress, job.total, job.result], ['done', 3, 3, { counted: 3 }]);

    let ran = 0;
    const self: Handler = { ...testJob, chunk: async () => { ran++; await cancelJob(db, stop, 'ann'); return ran; } };
    const stop = await add('self', { chunks: 5 });
    await runOne(db, { self });
    assert.deepEqual([(await get(stop)).state, ran], ['cancelled', 1]);

    const bad: Handler = { ...testJob, chunk: async () => { throw new Error('secret value'); } };
    const failed = await add('bad');
    await runOne(db, { bad });
    job = await get(failed);
    assert.deepEqual([job.state, job.error], ['failed', 'The job failed']);

    const stale = await add('test', { chunks: 2 });
    const age = () => db.query("UPDATE job SET heartbeat_at = now() - interval '1 hour' WHERE id = $1", [stale]);
    await claimJob(db); // a worker that then dies
    await age();
    await runOne(db);
    job = await get(stale);
    assert.deepEqual([job.state, job.attempt], ['done', 2]);

    await db.query("UPDATE job SET state = 'running', attempt = 3 WHERE id = $1", [stale]);
    await age();
    await runOne(db);
    assert.equal((await get(stale)).error, 'Stopped responding');
  } finally {
    await db.query(`DROP SCHEMA IF EXISTS ${schema} CASCADE`);
    await db.end();
  }
});
