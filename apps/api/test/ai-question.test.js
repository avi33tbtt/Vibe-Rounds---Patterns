const { test } = require('node:test');
const assert = require('node:assert/strict');
const { once } = require('node:events');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const pg = require('pg');
const { loadMigrations, migrate } = require('../../../db/migrate.js');
const { aiQuestionJob } = require('../src/ai-question.js');
const { createApp } = require('../src/app.js');
const { buildElements } = require('../src/elements.js');
const { runOne } = require('../src/runner.js');

const url = process.env.TEST_DATABASE_URL;
const skip = !url && !process.env.CI ? 'set TEST_DATABASE_URL to a throwaway database' : false;

test('suggested question: masked counts sent, reply checked, every call audited, nothing saved or run', { skip }, async () => {
  assert.ok(url, 'TEST_DATABASE_URL is not set');
  const db = new pg.Client({ connectionString: url });
  await db.connect();
  const schema = `ai_question_${process.pid}_${Date.now()}`;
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
    const route = `/api/batches/${batch.id}/question-suggestion`;

    assert.equal((await call(route, {})).status, 409); // AI is off
    await call('/api/ai/settings', { enabled: true, apiKey: 'sk-test-0123456789', model: 'a/b-model' });
    assert.equal((await call(`/api/batches/${other.id}/question-suggestion`, {})).status, 404);
    const before = await (await call(route)).json();
    assert.deepEqual([before.ready, before.elements], [true, 2]);

    const sent = [];
    const ask = async (reply) => {
      const fake = async (_to, options) => {
        sent.push(options.body);
        return { ok: true, json: async () => ({ choices: [{ message: { content: reply } }] }) };
      };
      const { job } = await (await call(route, {})).json();
      await runOne(db, { 'ai-question': aiQuestionJob(fake) });
      return (await (await call(`/api/jobs/${job}`)).json()).result;
    };
    const good = { kind: 'next', picks: [1, 2], results: [null, null], days: 90, reason: 'why' };
    const accepted = await ask(JSON.stringify(good));
    assert.deepEqual([accepted.label, accepted.question.steps.length], ['unverified', 2]);
    assert.equal((await ask(JSON.stringify({ ...good, picks: [1, 9] }))).ok, false);
    assert.ok(!sent.join().includes('SYN-SECRET'));
    assert.ok(sent[0].includes('<5'));

    const { rows } = await db.query("SELECT detail->>'outcome' AS outcome FROM vrp_audit_log WHERE method = 'CALL' ORDER BY id");
    assert.deepEqual(rows.map((r) => r.outcome), ['sending', 'reply accepted', 'sending', 'reply refused', 'sending again', 'reply refused']);
    assert.equal((await db.query('SELECT count(*)::int AS n FROM pattern')).rows[0].n, 0);
  } finally {
    server.closeAllConnections();
    server.close();
    await db.query(`DROP SCHEMA IF EXISTS ${schema} CASCADE`);
    await db.end();
  }
});
