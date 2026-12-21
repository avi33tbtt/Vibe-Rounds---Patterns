const { test } = require('node:test');
const assert = require('node:assert/strict');
const { once } = require('node:events');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const pg = require('pg');
const { loadMigrations, migrate } = require('../../../db/migrate.js');
const { aiTriageJob } = require('../src/ai-triage.js');
const { createApp } = require('../src/app.js');
const { runOne } = require('../src/runner.js');

const url = process.env.TEST_DATABASE_URL;
const skip = !url && !process.env.CI ? 'set TEST_DATABASE_URL to a throwaway database' : false;

test('triage: cost first, 20 links a call, labels kept, later failure keeps earlier ones', { skip }, async () => {
  assert.ok(url, 'TEST_DATABASE_URL is not set');
  const db = new pg.Client({ connectionString: url });
  await db.connect();
  const schema = `ai_triage_${process.pid}_${Date.now()}`;
  const password = 'long-test-password';
  const server = createApp({ db, username: 'boss', password }).listen(0, '127.0.0.1');
  await once(server, 'listening');
  try {
    await db.query(`CREATE SCHEMA ${schema}`);
    await db.query(`SET search_path TO ${schema}`);
    await migrate(db, await loadMigrations(pathToFileURL(path.join(__dirname, '../../../db/migrations/'))));
    let cookie = '';
    const call = (route, body) => fetch(`http://127.0.0.1:${server.address().port}${route}`, {
      method: body ? 'POST' : 'GET', headers: { 'content-type': 'application/json', cookie }, body: body && JSON.stringify(body),
    });
    cookie = (await call('/api/sign-in', { username: 'boss', password })).headers.get('set-cookie').split(';')[0];
    const elements = Array.from({ length: 25 }, (_, i) => ({ system: 's', code: `c${i}`, meaning: 'SYN-SECRET',
      patients: 30, both: 12, share: 0.6, baseRate: 0.3 }));
    const result = { element: { system: 's', code: '1', meaning: 'SYN-SECRET' }, elements };
    const countOf = async (owner) => (await db.query(
      `INSERT INTO job (owner, kind, state, params, result) VALUES ($1, 'co-occurrence', 'done', '{"batch":"1"}', $2) RETURNING id`,
      [owner, JSON.stringify(result)])).rows[0].id;
    const route = `/api/jobs/${await countOf('boss')}/triage`;

    assert.equal((await call(`/api/jobs/${await countOf('other')}/triage`)).status, 404);
    assert.equal((await call(route, {})).status, 409); // AI is off
    await call('/api/ai/settings', { enabled: true, apiKey: 'sk-test-0123456789', model: 'a/b-model' });
    const before = await (await call(route)).json();
    assert.deepEqual([before.links, before.calls, before.unnamed, before.last], [25, 2, 25, null]);

    const sent = [];
    const fake = async (_to, options) => {
      sent.push(options.body);
      if (sent.length > 1) return { ok: false, status: 429 };
      const links = Array.from({ length: 20 }, (_, i) => ({ id: i + 1, label: 'expected', reason: 'why' }));
      return { ok: true, json: async () => ({ choices: [{ message: { content: JSON.stringify({ links }) } }] }) };
    };
    assert.equal((await call(route, {})).status, 202);
    await runOne(db, { 'ai-triage': aiTriageJob(fake) });
    const { last } = await (await call(route)).json();
    assert.deepEqual([last.label, last.links.length], ['unverified', 20]);
    assert.match(last.error, /HTTP 429/);
    assert.ok(!sent.join().includes('SYN-SECRET'));
    const { rows } = await db.query("SELECT detail->>'outcome' AS o FROM vrp_audit_log WHERE method = 'CALL' ORDER BY id");
    assert.deepEqual(rows.map((r) => r.o), ['sending', 'reply accepted', 'sending', 'call failed']);
  } finally {
    server.close();
    await db.query(`DROP SCHEMA IF EXISTS ${schema} CASCADE`);
    await db.end();
  }
});
