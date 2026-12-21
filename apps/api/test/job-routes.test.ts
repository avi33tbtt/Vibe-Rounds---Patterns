import { test } from 'node:test';
import assert from 'node:assert/strict';
import { once } from 'node:events';
import type { AddressInfo } from 'node:net';
import pg from 'pg';
import { loadMigrations, migrate } from '../../../db/migrate.ts';
import { createApp } from '../src/app.ts';
import { addJob } from '../src/jobs.ts';
import { runOne } from '../src/runner.ts';

const url = process.env.TEST_DATABASE_URL;
const skip = !url && !process.env.CI ? 'set TEST_DATABASE_URL to a throwaway database' : false;

test('job routes: sign-in needed, start, status, cancel, owner only, audited', { skip }, async () => {
  assert.ok(url, 'TEST_DATABASE_URL is not set');
  const db = new pg.Client({ connectionString: url });
  await db.connect();
  const schema = `route_test_${process.pid}_${Date.now()}`;
  const account = { username: 'tester', password: 'long-test-password' };
  const server = createApp({ db, ...account }).listen(0, '127.0.0.1');
  await once(server, 'listening');
  try {
    await db.query(`CREATE SCHEMA ${schema}`);
    await db.query(`SET search_path TO ${schema}`);
    await migrate(db, await loadMigrations(new URL('../../../db/migrations/', import.meta.url)));
    let cookie = '';
    const call = (path: string, body?: object) => fetch(`http://127.0.0.1:${(server.address() as AddressInfo).port}${path}`, {
      method: body ? 'POST' : 'GET', headers: { 'content-type': 'application/json', cookie }, body: body && JSON.stringify(body),
    });

    assert.equal((await call('/api/jobs/test', {})).status, 401);
    cookie = (await call('/api/sign-in', account)).headers.get('set-cookie')!.split(';')[0];
    assert.equal((await call('/api/jobs/test', { chunks: 0 })).status, 400);
    const start = await call('/api/jobs/test', { chunks: 2 });
    assert.equal(start.status, 202);
    const { id } = await start.json() as { id: string };
    await runOne(db);
    assert.deepEqual(await (await call(`/api/jobs/${id}`)).json(),
      { id, kind: 'test', state: 'done', progress: 2, total: 2, result: { counted: 2 }, error: null });
    assert.equal((await call(`/api/jobs/${id}/cancel`, {})).status, 409);

    const theirs = await addJob(db, 'someone-else', 'test');
    for (const path of [`/api/jobs/${theirs}`, '/api/jobs/abc']) assert.equal((await call(path)).status, 404);
    assert.equal((await call(`/api/jobs/${theirs}/cancel`, {})).status, 404);

    const { rows } = await db.query("SELECT count(*)::int AS n FROM audit_log WHERE detail->>'job' = $1", [id]);
    assert.equal(rows[0].n, 3);
  } finally {
    server.close();
    await db.query(`DROP SCHEMA IF EXISTS ${schema} CASCADE`);
    await db.end();
  }
});
