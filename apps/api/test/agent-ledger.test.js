const { pathToFileURL } = require('node:url');
const { test } = require('node:test');
const assert = require('node:assert/strict');
const pg = require('pg');
const express = require('express');
const { loadMigrations, migrate } = require('../../../db/migrate.js');
const { createRun } = require('../src/agent-run.js');
const { agentLedgerRouter } = require('../src/agent-ledger.js');

const url = process.env.TEST_DATABASE_URL;
const skip = !url && !process.env.CI ? 'set TEST_DATABASE_URL to a throwaway database' : false;

test('discovery ledger: a person sets the status, and validated needs the same analysis on another batch', { skip }, async () => {
  const db = new pg.Client({ connectionString: url });
  await db.connect();
  const schema = `ledger_${process.pid}_${Date.now()}`;
  let server;
  try {
    await db.query(`CREATE SCHEMA ${schema}`);
    await db.query(`SET search_path TO ${schema}`);
    await migrate(db, await loadMigrations(pathToFileURL(`${__dirname}/`.concat('../../../db/migrations/'))));
    // One run on each of two batches, each with the same analysis and a saved discovery.
    const made = [];
    for (const name of ['a', 'b']) {
      const { rows: [{ id: batch }] } = await db.query(
        `INSERT INTO batch (name, suffix, owner, data_kind, resource_count, state)
         VALUES ($1, $1, 'ann', 'synthetic', 1, 'complete') RETURNING id`, [name]);
      const run = await createRun(db, 'ann', batch, 'Look');
      const add = (number, operation, args, view) => db.query(
        `INSERT INTO agent_step (run_id, number, operation, arguments, outcome, view) VALUES ($1, $2, $3, $4, 'done', $5)`,
        [run.id, number, operation, args, view]);
      await add(1, 'compare', { element: { system: 's', code: '1' } }, { runs: [{ patients: 12, steps: [] }] });
      await add(2, 'save_discovery', { question: 'q', step: 1, note: 'n' }, { saved: true });
      made.push({ batch, run: run.id });
    }
    const [first, second] = made;
    let user = 'ann';
    const app = express();
    app.use((_req, res, next) => { res.locals.user = user; next(); });
    app.use(agentLedgerRouter(db));
    server = app.listen(0);
    const root = `http://localhost:${server.address().port}/api`;
    const list = async () => (await (await fetch(`${root}/batches/${first.batch}/discoveries`)).json()).discoveries;
    const set = async (body) => (await fetch(`${root}/agent-runs/${first.run}/discoveries/2/status`,
      { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) })).status;

    const [found] = await list();
    assert.deepEqual([found.status, found.operation, found.denominators, found.modelText, found.question],
      ['candidate', 'compare', [12], 'unverified', 'q']);
    // Row P17.8: the checks come with it, and what the run tried is counted.
    assert.equal(found.checks[0].name, 'Denominator');
    const whole = await (await fetch(`${root}/batches/${first.batch}/discoveries`)).json();
    assert.deepEqual(whole.tried, [{ run: first.run, ran: 1, refused: 0, deadEnds: 0 }]);
    assert.equal(await set({ status: 'proven' }), 400);
    assert.equal(await set({ status: 'validated' }), 409);
    assert.equal(await set({ status: 'validated', other: { run: first.run, number: 1 } }), 409);
    assert.equal(await set({ status: 'validated', other: { run: second.run, number: 2 } }), 409);
    assert.equal(await set({ status: 'needs review' }), 200);
    assert.equal(await set({ status: 'validated', other: { run: second.run, number: 1 } }), 200);
    assert.equal((await list())[0].status, 'validated');
    await assert.rejects(db.query('DELETE FROM discovery_status'), /append only/);

    // Row P17.13: the owner's run downloads as a report with a checksum.
    const report = await fetch(`${root}/agent-runs/${first.run}/report`);
    assert.match(report.headers.get('content-disposition'), /agent-run-\d+\.md/);
    assert.match(await report.text(), /## Method[\s\S]*validated[\s\S]*SHA-256 of the text above this line: [0-9a-f]{64}/);

    user = 'ben';
    assert.deepEqual(await list(), []);
    assert.equal((await fetch(`${root}/agent-runs/${first.run}/report`)).status, 404);
    assert.equal(await set({ status: 'rejected' }), 404);
  } finally {
    server?.close();
    await db.query(`DROP SCHEMA IF EXISTS ${schema} CASCADE`);
    await db.end();
  }
});
