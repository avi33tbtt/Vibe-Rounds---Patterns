const { pathToFileURL } = require('node:url');
const { test } = require('node:test');
const assert = require('node:assert/strict');
const pg = require('pg');
const express = require('express');
const { loadMigrations, migrate } = require('../../../db/migrate.js');
const { runOne } = require('../src/runner.js');
const { cancelJob } = require('../src/jobs.js');
const { agentRunRouter, agentRunJob, createRun } = require('../src/agent-run.js');

const url = process.env.TEST_DATABASE_URL;
const skip = !url && !process.env.CI ? 'set TEST_DATABASE_URL to a throwaway database' : false;

test('agent run: steps are kept, a cancelled run resumes after them, and only the owner sees it', { skip }, async () => {
  const db = new pg.Client({ connectionString: url });
  await db.connect();
  const schema = `agentrun_${process.pid}_${Date.now()}`;
  let server;
  try {
    await db.query(`CREATE SCHEMA ${schema}`);
    await db.query(`SET search_path TO ${schema}`);
    await migrate(db, await loadMigrations(pathToFileURL(`${__dirname}/`.concat('../../../db/migrations/'))));
    const { rows: [{ id: batch }] } = await db.query(
      `INSERT INTO batch (name, suffix, owner, data_kind, resource_count, state)
       VALUES ('a', 'a', 'ann', 'synthetic', 1, 'complete') RETURNING id`);
    let user = 'ann';
    const app = express();
    app.use((_req, res, next) => { res.locals.user = user; next(); });
    app.use(agentRunRouter(db));
    server = app.listen(0);
    const call = async (path, method = 'GET') => {
      const reply = await fetch(`http://localhost:${server.address().port}/api/${path}`, { method });
      return { status: reply.status, body: await reply.json() };
    };

    const made = await createRun(db, 'ann', batch, 'Look around');
    let cancel = true;
    const kinds = { 'agent-run': agentRunJob(async (_run, steps) => {
      if (cancel && steps.length === 1) await cancelJob(db, made.job, 'ann');
      return steps.length < 3 ? { outcome: 'done', operation: 'population', view: { n: steps.length } } : { outcome: 'finished' };
    }) };
    await runOne(db, kinds);
    const stopped = (await call(`agent-runs/${made.id}`)).body;
    assert.deepEqual([stopped.state, stopped.steps.length], ['cancelled', 2]);

    cancel = false;
    assert.equal((await call(`agent-runs/${made.id}/resume`, 'POST')).status, 202);
    assert.equal((await call(`agent-runs/${made.id}/resume`, 'POST')).status, 409);
    await runOne(db, kinds);
    const done = (await call(`agent-runs/${made.id}`)).body;
    assert.deepEqual([done.state, done.steps.map((s) => s.outcome)], ['done', ['done', 'done', 'done', 'finished']]);
    assert.equal((await call(`agent-runs/${made.id}/cancel`, 'POST')).status, 409);
    await assert.rejects(db.query('DELETE FROM agent_step'), /append only/);
    assert.equal((await call(`batches/${batch}/agent-runs`)).body.runs.length, 1);

    const gone = await createRun(db, 'ann', batch, 'To delete');
    user = 'ben';
    assert.equal((await call(`agent-runs/${gone.id}/delete`, 'POST')).status, 404);
    user = 'ann';
    assert.equal((await call(`agent-runs/${gone.id}/delete`, 'POST')).status, 200);
    assert.equal((await call(`agent-runs/${gone.id}`)).status, 404);
    assert.equal((await call(`agent-runs/${gone.id}/delete`, 'POST')).status, 404);
    assert.equal((await call(`batches/${batch}/agent-runs`)).body.runs.length, 1);

    // Step by step: each job takes one step and leaves the run paused until asked again.
    const slow = await createRun(db, 'ann', batch, 'Step by step', {}, null, true);
    const next = () => fetch(`http://localhost:${server.address().port}/api/agent-runs/${slow.id}/resume`,
      { method: 'POST', headers: { 'content-type': 'application/json' }, body: '{"step":true}' });
    for (const [steps, state] of [[1, 'paused'], [2, 'paused'], [3, 'paused'], [4, 'done']]) {
      await runOne(db, kinds);
      const now = (await call(`agent-runs/${slow.id}`)).body;
      assert.deepEqual([now.steps.length, now.state], [steps, state]);
      assert.equal((await next()).status, state === 'paused' ? 202 : 409);
    }

    user = 'ben';
    for (const [path, method] of [[`agent-runs/${made.id}`], [`agent-runs/${made.id}/resume`, 'POST']]) {
      assert.equal((await call(path, method)).status, 404);
    }
    assert.deepEqual((await call(`batches/${batch}/agent-runs`)).body.runs, []);
  } finally {
    server?.close();
    await db.query(`DROP SCHEMA IF EXISTS ${schema} CASCADE`);
    await db.end();
  }
});
