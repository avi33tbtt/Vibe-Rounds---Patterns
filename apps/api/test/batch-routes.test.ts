import { test } from 'node:test';
import assert from 'node:assert/strict';
import { once } from 'node:events';
import type { AddressInfo } from 'node:net';
import pg from 'pg';
import { loadMigrations, migrate } from '../../../db/migrate.ts';
import { buildFixture } from '../../../packages/core/fixture/syn001.ts';
import { createApp } from '../src/app.ts';
import { runOne } from '../src/runner.ts';

const url = process.env.TEST_DATABASE_URL;
const skip = !url && !process.env.CI ? 'set TEST_DATABASE_URL to a throwaway database' : false;

test('batch route: sign-in and attestation needed, imports, audited', { skip }, async () => {
  assert.ok(url, 'TEST_DATABASE_URL is not set');
  const db = new pg.Client({ connectionString: url });
  await db.connect();
  const schema = `batch_route_test_${process.pid}_${Date.now()}`;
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
    const bundle = buildFixture();
    assert.equal((await call('/api/batches', { dataKind: 'synthetic', bundle })).status, 401);
    cookie = (await call('/api/sign-in', account)).headers.get('set-cookie')!.split(';')[0];
    assert.equal((await call('/api/batches', { bundle })).status, 400);
    assert.equal((await call('/api/batches', { dataKind: 'synthetic', bundle: {} })).status, 400);
    const sent = await call('/api/batches', { dataKind: 'synthetic', bundle });
    assert.equal(sent.status, 202);
    const { batch, job } = await sent.json() as { batch: string; job: string };
    await runOne(db);
    const status = await (await call(`/api/jobs/${job}`)).json() as { state: string; result: unknown };
    assert.deepEqual([status.state, status.result], ['done', { batch, stored: 246, problems: [] }]);
    const { rows } = await db.query("SELECT count(*)::int AS n FROM audit_log WHERE detail->>'batch' = $1", [batch]);
    assert.equal(rows[0].n, 1);
  } finally {
    server.close();
    await db.query(`DROP SCHEMA IF EXISTS ${schema} CASCADE`);
    await db.end();
  }
});
