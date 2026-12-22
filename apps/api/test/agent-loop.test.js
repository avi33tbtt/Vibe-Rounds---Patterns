const { pathToFileURL } = require('node:url');
const { test } = require('node:test');
const assert = require('node:assert/strict');
const pg = require('pg');
const express = require('express');
const { loadMigrations, migrate } = require('../../../db/migrate.js');
const { storeResources } = require('../src/batches.js');
const { askModel } = require('../src/ai-provider.js');
const { runOne } = require('../src/runner.js');
const { agentRunJob, readSteps } = require('../src/agent-run.js');
const { agentStep, agentStartRouter } = require('../src/agent-loop.js');

const url = process.env.TEST_DATABASE_URL;
const skip = !url && !process.env.CI ? 'set TEST_DATABASE_URL to a throwaway database' : false;

const run = (operation, args) => ({ action: 'run', operation, arguments: args, reason: 'r' });
const one = { system: 's', code: '1' };

test('agent loop: a confirmed run takes checked steps, sends no ids, and stops at its limits', { skip }, async () => {
  const db = new pg.Client({ connectionString: url });
  await db.connect();
  const schema = `agentloop_${process.pid}_${Date.now()}`;
  let server;
  try {
    await db.query(`CREATE SCHEMA ${schema}`);
    await db.query(`SET search_path TO ${schema}`);
    await migrate(db, await loadMigrations(pathToFileURL(`${__dirname}/`.concat('../../../db/migrations/'))));
    const { rows: [{ id: batch }] } = await db.query(
      `INSERT INTO batch (name, suffix, owner, data_kind, resource_count, state)
       VALUES ('l', 'l', 'ann', 'synthetic', 1, 'complete') RETURNING id`);
    const ids = Array.from({ length: 20 }, (_, i) => `patient-${String(i).padStart(2, '0')}`);
    await db.query(
      `INSERT INTO element_record (batch_id, resource_type, resource_id, patient_id, system, code, time_kind, time_start)
       SELECT $1, 'Condition', id, id, 's', '1', 'onset', '2020-05-17' FROM unnest($2::text[]) AS id`, [batch, ids.slice(0, 12)]);
    await storeResources(db, { name: 'l', suffix: 'l' }, ids.map((id) => ({ resourceType: 'Patient', id, gender: 'female' })));
    await db.query(`INSERT INTO app_setting (key, value)
      VALUES ('ai.enabled', 'true'), ('ai.apiKey', 'test-key-123456'), ('ai.model', 'demo/model')`);

    const app = express();
    app.use((_req, res, next) => { res.locals.user = 'ann'; next(); });
    app.use(agentStartRouter(db));
    server = app.listen(0);
    const root = `http://localhost:${server.address().port}/api/batches/${batch}`;
    const start = (body) => fetch(`${root}/agent-runs`,
      { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });
    const plan = await (await fetch(`${root}/agent-plan`)).json();
    assert.deepEqual([plan.ready, plan.limits], [true, { operations: 12, calls: 15 }]);
    assert.equal((await start({})).status, 409);
    const confirm = { provider: plan.provider, model: plan.model };

    const sent = [];
    const model = (replies) => agentRunJob(agentStep(async (_url, options) => {
      sent.push(options.body);
      const reply = replies.length > 1 ? replies.shift() : replies[0];
      return { ok: true, json: async () => ({ choices: [{ message: { content: JSON.stringify(reply) } }] }) };
    }));
    const made = await (await start({ confirm })).json();
    await runOne(db, { 'agent-run': model([
      { questions: ['How common is it?'] }, run('element', { element: one }), run('sql', {}),
      run('save_discovery', { question: 'q', step: 3, note: 'n' }), run('compare', { element: one }),
      { action: 'finish', reason: 'Enough' },
    ]) });
    const steps = await readSteps(db, made.id);
    assert.deepEqual(steps.map((s) => [s.operation, s.outcome]), [['inspect', 'done'], ['propose', 'done'], ['element', 'done'],
      [null, 'refused'], ['save_discovery', 'done'], ['compare', 'done'], [null, 'finished']]);
    // 12 with and 8 without: both are shown, and nothing identifying went to the model.
    assert.deepEqual(steps[5].view.runs.map((r) => r.patients), [12, 8]);
    assert.doesNotMatch(sent.join(), /patient-|05-17|test-key/);

    // A model that never finishes is stopped by the operation limit.
    const endless = await (await start({ confirm })).json();
    await runOne(db, { 'agent-run': model([{ questions: ['q'] }, run('population', {})]) });
    const many = await readSteps(db, endless.id);
    assert.equal(many.filter((s) => s.operation === 'population').length, 12);
    assert.match(many.at(-1).reason, /12 operations/);
    // One that is always refused is stopped by the call limit.
    const stuck = await (await start({ confirm })).json();
    await runOne(db, { 'agent-run': model([{ nonsense: true }]) });
    const bad = await readSteps(db, stuck.id);
    assert.equal(bad.reduce((n, s) => n + s.calls, 0), 15);
    assert.match(bad.at(-1).reason, /15 model calls/);
    // Row P17.12: a follow-up of a saved discovery carries it to the model, under the same limits.
    assert.equal((await start({ confirm, followUp: { run: made.id, number: 3 } })).status, 404);
    const next = await (await start({ confirm, followUp: { run: made.id, number: 5 } })).json();
    const from = sent.length;
    await runOne(db, { 'agent-run': model([{ questions: ['q'] }, run('cohort', { include: [one] }),
      { action: 'finish', reason: 'Enough' }]) });
    assert.match(sent[from], /followUp/);
    const followed = await readSteps(db, next.id);

    // A passing failure is tried again, and both tries count.
    const retried = await (await start({ confirm })).json();
    let tried = 0;
    await runOne(db, { 'agent-run': agentRunJob(agentStep(async (_url, options) => {
      sent.push(options.body);
      tried += 1;
      if (tried === 1) return { ok: false, status: 429 };
      const reply = tried === 2 ? { questions: ['q'] } : { action: 'finish', reason: 'Enough' };
      return { ok: true, json: async () => ({ choices: [{ message: { content: JSON.stringify(reply) } }] }) };
    }, async () => {})) });
    assert.deepEqual((await readSteps(db, retried.id)).map((s) => s.calls), [0, 2, 1]);
    assert.deepEqual(followed.map((s) => s.outcome), ['done', 'done', 'done', 'finished']);
    const { rows: [{ n }] } = await db.query(`SELECT count(*)::int AS n FROM vrp_audit_log WHERE route = 'agent-step' AND status = 102`);
    assert.equal(n, sent.length);
  } finally {
    server?.close();
    await db.query(`DROP SCHEMA IF EXISTS ${schema} CASCADE`);
    await db.end();
  }
});

test('model call errors: passing ones can be retried, a rejected key cannot', async () => {
  const settings = { provider: 'openrouter', apiKey: 'k', model: 'm' };
  const ask = (reply) => askModel(settings, { system: 's', user: 'u', maxTokens: 1 }, async () => reply);
  const empty = { ok: true, json: async () => ({ choices: [{ message: { content: '' } }] }) };
  for (const [reply, retry] of [[{ ok: false, status: 429 }, true], [{ ok: false, status: 503 }, true],
    [empty, true], [{ ok: false, status: 401 }, false]]) {
    await assert.rejects(ask(reply), (error) => error.safe === true && error.retry === retry);
  }
});
