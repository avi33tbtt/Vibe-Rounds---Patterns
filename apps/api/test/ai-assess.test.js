const { test } = require('node:test');
const assert = require('node:assert/strict');
const { once } = require('node:events');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const pg = require('pg');
const { loadMigrations, migrate } = require('../../../db/migrate.js');
const { checkReply } = require('../../../packages/core/ai/reply.js');
const { aiAssessmentJob } = require('../src/ai-assess.js');
const { createApp } = require('../src/app.js');
const { runOne } = require('../src/runner.js');
const { evidenceFromStates } = require('../../../packages/core/patterns/evidence.js');

const url = process.env.TEST_DATABASE_URL;
const skip = !url && !process.env.CI ? 'set TEST_DATABASE_URL to a throwaway database' : false;
const good = { verdict: 'cannot tell', summary: 'Crude timing only.', caveats: ['No comparison group.'] };

test('a reply with the wrong shape is refused whole', () => {
  assert.deepEqual(checkReply(`\`\`\`json\n${JSON.stringify(good)}\n\`\`\``), good);
  for (const bad of ['yes', '[]', 'null', { ...good, verdict: 'confirmed' }, { ...good, extra: 1 },
    { ...good, summary: '' }, { ...good, caveats: Array(6).fill('x') }]) {
    assert.equal(checkReply(typeof bad === 'string' ? bad : JSON.stringify(bad)), null);
  }
});

test('assessment: aggregates sent, reply labelled unverified, every call audited, no status changed', { skip }, async () => {
  assert.ok(url, 'TEST_DATABASE_URL is not set');
  const db = new pg.Client({ connectionString: url });
  await db.connect();
  const schema = `ai_assess_${process.pid}_${Date.now()}`;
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
    const definition = { a: { system: 's', code: '1' }, b: { system: 's', code: '2' } };
    const { id } = await (await call('/api/patterns', { name: 'SYN-SECRET name', definition })).json();
    await db.query("INSERT INTO batch (name, suffix, owner, data_kind, resource_count) VALUES ('b', 'b', 'boss', 'synthetic', 1)");
    const stored = evidenceFromStates([...Array(20).fill('B after A'), ...Array(10).fill('no B recorded')]);
    const { rows: [{ id: run }] } = await db.query(
      `INSERT INTO evidence_run (owner, pattern_id, version, batch_id, result) VALUES ('boss', $1, 1, 1, $2) RETURNING id`,
      [id, JSON.stringify(stored)]);
    const route = `/api/patterns/${id}/runs/${run}/assessment`;

    assert.equal((await call(route, {})).status, 409); // AI is off
    await call('/api/ai/settings', { enabled: true, apiKey: 'sk-test-0123456789', model: 'a/b-model' });
    assert.equal((await call(`/api/patterns/${id}/runs/999/assessment`, {})).status, 404);

    const before = await (await call(route)).json();
    assert.deepEqual([before.ready, before.warnings.length], [true, 2]); // no names are loaded
    const sent = [];
    const ask = async (reply) => {
      const fake = async (_to, options) => {
        sent.push(options.body);
        return { ok: true, json: async () => ({ choices: [{ message: { content: reply } }] }) };
      };
      const { job } = await (await call(route, {})).json();
      await runOne(db, { 'ai-assessment': aiAssessmentJob(fake) });
      return (await (await call(`/api/jobs/${job}`)).json()).result;
    };
    const accepted = await ask(JSON.stringify(good));
    assert.deepEqual([accepted.label, accepted.assessment], ['unverified', good]);
    const refused = await ask('It is confirmed.');
    assert.deepEqual([refused.ok, refused.raw], [false, 'It is confirmed.']);
    assert.match(refused.error, /did not reply with a JSON object, twice/);
    assert.match(sent.at(-1), /Your last reply was refused/);
    assert.ok(!sent.join().includes('SYN-SECRET'));
    assert.match(sent[0], /patientsWithA/);

    const { rows } = await db.query("SELECT detail->>'outcome' AS outcome FROM vrp_audit_log WHERE method = 'CALL' ORDER BY id");
    assert.deepEqual(rows.map((r) => r.outcome), ['sending', 'reply accepted', 'sending', 'reply refused', 'sending again', 'reply refused']);
    const { labels } = await (await call(`/api/patterns/${id}/reviews`)).json();
    assert.equal(labels[0].label, 'draft');
  } finally {
    server.close();
    await db.query(`DROP SCHEMA IF EXISTS ${schema} CASCADE`);
    await db.end();
  }
});
