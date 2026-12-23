const { test } = require('node:test');
const assert = require('node:assert/strict');
const { once } = require('node:events');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const pg = require('pg');
const { loadMigrations, migrate } = require('../../../db/migrate.js');
const { aiSummaryJob } = require('../src/ai-summary.js');
const { createApp } = require('../src/app.js');
const { buildElements } = require('../src/elements.js');
const { runOne } = require('../src/runner.js');

const url = process.env.TEST_DATABASE_URL;
const skip = !url && !process.env.CI ? 'set TEST_DATABASE_URL to a throwaway database' : false;

test('patient summary: owner only, confirmed, no ids or dates sent, reply read once and not stored', { skip }, async () => {
  assert.ok(url, 'TEST_DATABASE_URL is not set');
  const db = new pg.Client({ connectionString: url });
  await db.connect();
  const schema = `ai_summary_${process.pid}_${Date.now()}`;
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
    const insert = (owner) => db.query(
      `INSERT INTO batch (name, suffix, owner, data_kind, resource_count, state, completed_at)
       VALUES ($1, $1, $1, 'synthetic', 2, 'complete', now()) RETURNING id`, [owner]);
    const { rows: [batch] } = await insert('boss');
    const { rows: [other] } = await insert('ben');
    await buildElements(db, batch, ['1', '2'].map((code) => ({
      resourceType: 'Condition', id: `SYN-SECRET-${code}`, subject: { reference: 'Patient/SYN-SECRET' },
      code: { coding: [{ system: 's', code }] }, onsetDateTime: '2024-01-01',
    })));
    const route = `/api/batches/${batch.id}/patients/SYN-SECRET/summary`;

    assert.equal((await call(route, { confirm: true })).status, 409); // AI is off
    await call('/api/ai/settings', { enabled: true, apiKey: 'sk-test-0123456789', model: 'a/b-model' });
    assert.equal((await call(route.replace(`/${batch.id}/`, `/${other.id}/`), { confirm: true })).status, 404);
    assert.equal((await call(route, {})).status, 400);
    assert.equal((await (await call(route)).json()).events, 2);

    const sent = [];
    const ask = async (reply) => {
      const fake = async (_to, options) => {
        sent.push(options.body);
        return { ok: true, json: async () => ({ choices: [{ message: { content: reply } }] }) };
      };
      const { job, key } = await (await call(route, { confirm: true })).json();
      await runOne(db, { 'ai-summary': aiSummaryJob(fake) });
      return { key, job: (await (await call(`/api/jobs/${job}`)).json()).result };
    };
    const line = [{ text: 'Recorded entry here.', refs: [1] }];
    const good = await ask(JSON.stringify({ summary: line, timeline: line }));
    assert.deepEqual(good.job, { ok: true });
    const read = await (await call(`${route}/${good.key}`)).json();
    assert.deepEqual([read.label, read.summary[0].refs, read.sources.map((x) => x.date)], ['unverified', [1], ['2024-01-01']]);
    assert.equal((await call(`${route}/${good.key}`)).status, 404); // read once
    const bad = [{ text: 'Recorded entry here.', refs: [9] }];
    assert.equal((await ask(JSON.stringify({ summary: bad, timeline: line }))).job.ok, false);
    assert.ok(!/SYN-SECRET|2024-01/.test(sent.join()));
    const stored = await db.query('SELECT coalesce(jsonb_agg(result), \'[]\')::text AS all FROM job');
    assert.ok(!stored.rows[0].all.includes('Recorded entry'));
  } finally {
    server.closeAllConnections();
    server.close();
    await db.query(`DROP SCHEMA IF EXISTS ${schema} CASCADE`);
    await db.end();
  }
});
