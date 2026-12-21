import { test } from 'node:test';
import assert from 'node:assert/strict';
import { once } from 'node:events';
import type { AddressInfo } from 'node:net';
import { createApp } from '../src/app.ts';
import type { AuthOptions } from '../src/auth.ts';

// Stands for the session table (the SQL itself is tested in sessions.test.ts).
function fakeDb() {
  const rows = new Map<unknown, unknown>();
  return {
    async query(text: string, values: unknown[] = []) {
      if (text.startsWith('INSERT')) rows.set(values[0], values[1]);
      if (text.startsWith('UPDATE')) rows.delete(values[0]);
      return { rows: text.startsWith('SELECT') && rows.has(values[0]) ? [{ user_name: rows.get(values[0]) }] : [] };
    },
  };
}

async function withServer(options: Partial<AuthOptions>, run: (call: (path: string, body?: unknown, cookie?: string) => Promise<Response>) => Promise<void>) {
  const server = createApp({ db: fakeDb(), username: 'tester', password: 'long-test-password', ...options }).listen(0, '127.0.0.1');
  await once(server, 'listening');
  const base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  try {
    await run((path, body, cookie = '') => fetch(base + path, {
      method: body === undefined ? 'GET' : 'POST',
      headers: { 'content-type': 'application/json', cookie },
      body: body === undefined ? undefined : typeof body === 'string' ? body : JSON.stringify(body),
    }));
  } finally {
    server.close();
  }
}

const good = { username: 'tester', password: 'long-test-password' };

test('sign in, use the session, sign out; everything else is refused', () => withServer({}, async (call) => {
  assert.equal((await call('/api/me')).status, 401);
  assert.equal((await call('/api/anything')).status, 401);
  assert.equal((await call('/api/me', undefined, 'vr_session=made-up')).status, 401);
  const res = await call('/api/sign-in', good);
  assert.equal(res.status, 200);
  const set = res.headers.get('set-cookie')!;
  for (const flag of [/HttpOnly/, /SameSite=Strict/, /Secure/]) assert.match(set, flag);
  const cookie = set.split(';')[0];
  assert.deepEqual(await (await call('/api/me', undefined, cookie)).json(), { user: 'tester', role: 'admin' });
  assert.equal((await call('/api/sign-out', {}, cookie)).status, 200);
  assert.equal((await call('/api/me', undefined, cookie)).status, 401);
}));

test('wrong and bad input are refused, and tries are limited', () => withServer({}, async (call) => {
  assert.equal((await call('/api/sign-in', '{bad')).status, 400);
  for (let i = 0; i < 5; i++) assert.equal((await call('/api/sign-in', { ...good, password: 'wrong' })).status, 401);
  assert.equal((await call('/api/sign-in', good)).status, 429);
}));

test('sign-in stays locked when unset or too short', async () => {
  for (const password of [undefined, '', 'short']) {
    await withServer({ password }, async (call) => {
      assert.equal((await call('/api/sign-in', { username: 'tester', password })).status, 503);
    });
  }
});
