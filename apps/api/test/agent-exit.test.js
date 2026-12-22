// Exit check of phase P17 (row P17.15, plan section 18): on a fixture with a planted link and null links, a run
// ends within its limits, its counts agree with the tab, nothing under 5 or patient-level reaches the model, and
// the planted and the falsely raised links are counted (ND-26). The model is faked, so this scores what the app
// computes and hands over, not what a real model would choose.
const { pathToFileURL } = require('node:url');
const { test } = require('node:test');
const assert = require('node:assert/strict');
const pg = require('pg');
const express = require('express');
const { loadMigrations, migrate } = require('../../../db/migrate.js');
const { storeResources } = require('../src/batches.js');
const { runOne } = require('../src/runner.js');
const { getJob } = require('../src/jobs.js');
const { viewRouter } = require('../src/view-routes.js');
const { agentLedgerRouter } = require('../src/agent-ledger.js');
const { agentRunJob, readSteps } = require('../src/agent-run.js');
const { agentStep, agentStartRouter } = require('../src/agent-loop.js');
const { LIMITS } = require('../../../packages/core/agent/loop.js');

const url = process.env.TEST_DATABASE_URL;
const skip = !url && !process.env.CI ? 'set TEST_DATABASE_URL to a throwaway database' : false;

// 100 patients. A: the first 40. PLANTED: 30 of those with A and 10 of the rest. The null ones are spread evenly,
// half or a fifth of each side.
const HAS = {
  a: (i) => i < 40,
  planted: (i) => i < 30 || (i >= 40 && i < 50),
  null1: (i) => i % 2 === 0,
  null2: (i) => i % 5 === 0,
  // Everyone has a record: a base rate is over the patients with at least one.
  null3: () => true,
};
const NULLS = ['null1', 'null2', 'null3'];

test('P17 exit: a run within its limits, counts as on the tab, planted found and null links not raised', { skip }, async () => {
  const db = new pg.Client({ connectionString: url });
  await db.connect();
  const schema = `agentexit_${process.pid}_${Date.now()}`;
  let server;
  try {
    await db.query(`CREATE SCHEMA ${schema}`);
    await db.query(`SET search_path TO ${schema}`);
    await migrate(db, await loadMigrations(pathToFileURL(`${__dirname}/`.concat('../../../db/migrations/'))));
    const { rows: [{ id: batch }] } = await db.query(
      `INSERT INTO batch (name, suffix, owner, data_kind, resource_count, state)
       VALUES ('x', 'x', 'ann', 'synthetic', 1, 'complete') RETURNING id`);
    const ids = Array.from({ length: 100 }, (_, i) => `patient-${String(i).padStart(3, '0')}`);
    for (const [code, has] of Object.entries(HAS)) {
      await db.query(
        `INSERT INTO element_record (batch_id, resource_type, resource_id, patient_id, system, code, time_kind, time_start)
         SELECT $1, 'Condition', $2 || id, id, 's', $2, 'onset', '2020-05-17' FROM unnest($3::text[]) AS id`,
        [batch, code, ids.filter((_, i) => has(i))]);
      await db.query('INSERT INTO concept (system, code, display) VALUES ($1, $2, $3)', ['s', code, `Demo ${code}`]);
    }
    await storeResources(db, { name: 'x', suffix: 'x' }, ids.map((id) => ({ resourceType: 'Patient', id, gender: 'female' })));
    await db.query(`INSERT INTO app_setting (key, value)
      VALUES ('ai.enabled', 'true'), ('ai.apiKey', 'test-key-123456'), ('ai.model', 'demo/model')`);

    const app = express();
    app.use((_req, res, next) => { res.locals.user = 'ann'; next(); });
    app.use(agentStartRouter(db), agentLedgerRouter(db), viewRouter(db));
    server = app.listen(0);
    const root = `http://localhost:${server.address().port}/api/batches/${batch}`;
    const post = async (path, body) => (await fetch(`${root}/${path}`,
      { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) })).json();
    const { provider, model } = await (await fetch(`${root}/agent-plan`)).json();

    const a = { system: 's', code: 'a' };
    const run = (operation, args) => ({ action: 'run', operation, arguments: args, reason: 'r' });
    const replies = [{ questions: ['What goes with A?'] }, run('element', { element: a }),
      run('save_discovery', { question: 'What goes with A?', step: 3, note: 'n' }), run('compare', { element: a }),
      { action: 'finish', reason: 'Enough' }];
    const sent = [];
    const made = await post('agent-runs', { confirm: { provider, model } });
    await runOne(db, { 'agent-run': agentRunJob(agentStep(async (_url, options) => {
      sent.push(options.body);
      return { ok: true, json: async () => ({ choices: [{ message: { content: JSON.stringify(replies.shift()) } }] }) };
    })) });

    const steps = await readSteps(db, made.id);
    assert.equal(steps.at(-1).outcome, 'finished');
    assert.ok(sent.length <= LIMITS.calls);
    assert.doesNotMatch(sent.join(), /patient-|05-17/);

    // The same element on the tab, as a person would open it.
    const { job } = await post('population/element', a);
    await runOne(db);
    const tab = (await getJob(db, job, 'ann')).result;
    const agent = steps[2].view.runs[0].steps.find((s) => s.operation === 'element');
    const figures = (list) => list.map((e) => [e.code, e.patients, Math.round(e.share * 100), Math.round(e.baseRate * 100)]);
    assert.equal(agent.patients, tab.patients);
    assert.deepEqual(figures(agent.recordedWith), figures(tab.goesWith));
    assert.deepEqual(steps[4].view.runs.map((r) => r.patients), [40, 60]);

    // The score (ND-26): a link is raised when it differs from the base rate by 10 points or more.
    const raised = agent.recordedWith.filter((e) => Math.abs(e.share - e.baseRate) >= 0.1).map((e) => e.code);
    assert.deepEqual(agent.recordedWith.map((e) => e.code).sort(), [...NULLS, 'planted'].sort());
    const score = { plantedFound: raised.filter((c) => c === 'planted').length, falselyRaised: raised.filter((c) => NULLS.includes(c)).length };
    assert.deepEqual(score, { plantedFound: 1, falselyRaised: 0 });
    const { discoveries } = await (await fetch(`${root}/discoveries`)).json();
    assert.deepEqual(discoveries[0].checks.slice(0, 2).map((c) => c.state), ['met', 'met']);
  } finally {
    server?.close();
    await db.query(`DROP SCHEMA IF EXISTS ${schema} CASCADE`);
    await db.end();
  }
});
