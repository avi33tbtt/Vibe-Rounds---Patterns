import { test } from 'node:test';
import assert from 'node:assert/strict';
import { once } from 'node:events';
import type { AddressInfo } from 'node:net';
import pg from 'pg';
import { loadMigrations, migrate } from '../../../db/migrate.ts';
import { createApp } from '../src/app.ts';
import { writeAudit } from '../src/audit.ts';
import type { Db } from '../src/sessions.ts';

const account = { username: 'tester', password: 'long-test-password' };

async function signIn(db: Db, body: object, path = '/api/sign-in') {
  const server = createApp({ db, ...account }).listen(0, '127.0.0.1');
  await once(server, 'listening');
  try {
    return await fetch(`http://127.0.0.1:${(server.address() as AddressInfo).port}${path}`, {
      method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body),
    });
  } finally {
    server.close();
  }
}

test('sign-ins, failures and refusals each write one line, without the typed text or address path', async () => {
  const lines: unknown[][] = [];
  const db: Db = { async query(text, values = []) { if (text.includes('audit_log')) lines.push(values); return { rows: [] }; } };
  await signIn(db, account);
  await signIn(db, { ...account, password: 'wrong-secret' });
  await signIn(db, {}, '/api/patient/CASE-1');
  assert.deepEqual(lines.map((l) => l.slice(0, 4)), [
    ['tester', 'POST', '/api/sign-in', 200],
    [null, 'POST', '/api/sign-in', 401],
    [null, 'POST', '(no route)', 401],
  ]);
  assert.doesNotMatch(JSON.stringify(lines), /wrong-secret|CASE-1|long-test-password/);
});

test('if the line cannot be saved, nothing is given out', async () => {
  const db: Db = { async query(text) { if (text.includes('audit_log')) throw new Error('full disk'); return { rows: [] }; } };
  const res = await signIn(db, account);
  assert.equal(res.status, 500);
  assert.equal(res.headers.get('set-cookie'), null);
});

const url = process.env.TEST_DATABASE_URL;
const skip = !url && !process.env.CI ? 'set TEST_DATABASE_URL to a throwaway database' : false;

test('audit lines cannot be changed or removed', { skip }, async () => {
  assert.ok(url, 'TEST_DATABASE_URL is not set');
  const db = new pg.Client({ connectionString: url });
  await db.connect();
  const schema = `audit_test_${process.pid}_${Date.now()}`;
  try {
    await db.query(`CREATE SCHEMA ${schema}`);
    await db.query(`SET search_path TO ${schema}`);
    await migrate(db, await loadMigrations(new URL('../../../db/migrations/', import.meta.url)));
    await writeAudit(db, { user: 'tester', method: 'GET', route: '/api/me', status: 200, address: null, detail: { n: 1 } });
    for (const sql of ['UPDATE audit_log SET status = 0', 'DELETE FROM audit_log', 'TRUNCATE audit_log']) {
      await assert.rejects(db.query(sql), /append only/);
    }
  } finally {
    await db.query(`DROP SCHEMA IF EXISTS ${schema} CASCADE`);
    await db.end();
  }
});
