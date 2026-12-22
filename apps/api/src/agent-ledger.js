// The discovery ledger (row P17.7, ND-47): what agent runs saved, with its evidence and the status a person gave it.
// No job or model call writes a status. Owner only.
const { createHash } = require('node:crypto');
const express = require('express');
const { rank, tried, RANKING } = require('../../../packages/core/agent/checks.js');
const { agentReportOf } = require('../../../packages/core/agent/report.js');
const { getJob } = require('./jobs.js');
const { readSteps, stateOf } = require('./agent-run.js');

const STATUSES = ['candidate', 'needs review', 'rejected', 'validated'];
const LIMITS = [
  'The question and the note are the model’s own words and are unverified.',
  'Recorded together or in order is not cause. Age, sex, time window and missing data may explain it.',
  'Many looks find chance links. A result on the batch it was found in is not a test.',
];
const ID = /^[1-9]\d{0,17}$/;
const NUMBER = /^[1-9]\d{0,3}$/;

// Saved steps of the owner's runs, each with the step it rests on and its latest status.
const SAVED = `
  SELECT a.id AS run, s.number, a.batch_id AS batch, s.arguments->>'question' AS question, s.arguments->>'note' AS note,
    f.number AS "fromStep", f.operation, f.arguments AS parameters, f.view AS result, s.created_at AS "createdAt",
    coalesce((SELECT status FROM discovery_status d WHERE d.run_id = a.id AND d.number = s.number
      ORDER BY d.id DESC LIMIT 1), 'candidate') AS status
  FROM agent_run a
  JOIN agent_step s ON s.run_id = a.id AND s.operation = 'save_discovery' AND s.outcome = 'done'
  JOIN agent_step f ON f.run_id = a.id AND f.number = (s.arguments->>'step')::int
  WHERE a.owner = $1 AND a.deleted_at IS NULL`;

const shaped = (row) => ({
  ...row, modelText: 'unverified', limits: LIMITS,
  // How many patients each group of the result holds.
  denominators: (row.result?.runs ?? []).map((r) => r.patients ?? null),
});

function agentLedgerRouter(db) {
  const router = express.Router();

  router.get('/api/batches/:batch/discoveries', async (req, res) => {
    const { batch } = req.params;
    const { rows } = ID.test(batch)
      ? await db.query(`${SAVED} AND a.batch_id = $2 ORDER BY a.id DESC, s.number LIMIT 200`, [res.locals.user, batch])
      : { rows: [] };
    res.locals.auditDetail = { batch };
    // Every run of the batch, with all it tried, so that dead ends are seen beside what was saved.
    const { rows: runs } = ID.test(batch) ? await db.query(
      'SELECT id FROM agent_run WHERE owner = $1 AND batch_id = $2 AND deleted_at IS NULL ORDER BY id DESC LIMIT 100', [res.locals.user, batch])
      : { rows: [] };
    const counted = [];
    for (const { id } of runs) counted.push({ run: id, ...tried(await readSteps(db, id)) });
    res.json({ discoveries: rank(rows.map(shaped)), ranking: RANKING, tried: counted });
  });

  // Downloads one of the owner's runs as a masked report (row P17.13). The manifest at the end holds the checksum
  // of everything above it, and the audit log keeps the same one (ND-22).
  router.get('/api/agent-runs/:run/report', async (req, res) => {
    const { run } = req.params;
    const { rows: [found] } = ID.test(run) ? await db.query(
      `SELECT id, batch_id AS batch, objective, provider, model, job_id AS job, created_at AS "createdAt",
         follow_run AS "followRun", follow_number AS "followNumber" FROM agent_run WHERE id = $1 AND owner = $2 AND deleted_at IS NULL`,
      [run, res.locals.user]) : { rows: [] };
    if (!found) return void res.status(404).json({ error: 'No such run' });
    const { rows } = await db.query(`${SAVED} AND a.id = $2 ORDER BY s.number`, [res.locals.user, found.id]);
    const steps = await readSteps(db, found.id);
    const body = agentReportOf({
      run: { ...found, createdAt: found.createdAt.toISOString() },
      state: stateOf(await getJob(db, found.job, res.locals.user), steps),
      steps, discoveries: rows,
    });
    const sha256 = createHash('sha256').update(body).digest('hex');
    res.locals.auditDetail = { batch: found.batch, agentRun: found.id, export: 'agent-report', sha256 };
    res.attachment(`agent-run-${found.id}.md`).type('text/markdown; charset=utf-8')
      .send(`${body}\n---\nManifest: agent run ${found.id}; SHA-256 of the text above this line: ${sha256}\n`);
  });

  // Body: { status, other?: { run, number } }. other is a step on another batch, needed for "validated" only.
  router.post('/api/agent-runs/:run/discoveries/:number/status', express.json({ limit: '1kb' }), async (req, res) => {
    const { run, number } = req.params;
    const { rows: [found] } = ID.test(run) && NUMBER.test(number)
      ? await db.query(`${SAVED} AND a.id = $2 AND s.number = $3`, [res.locals.user, run, number]) : { rows: [] };
    if (!found) return void res.status(404).json({ error: 'No such discovery' });
    res.locals.auditDetail = { batch: found.batch, agentRun: found.run, step: found.number };
    const { status, other } = req.body ?? {};
    if (!STATUSES.includes(status)) return void res.status(400).json({ error: `Status is one of: ${STATUSES.join(', ')}` });
    let rests = [null, null];
    if (status === 'validated') {
      // The same operation with the same parameters, with a result, on another of the owner's batches. The app
      // checks that it exists; whether the two agree is the person's judgement.
      const { rows } = ID.test(String(other?.run)) && NUMBER.test(String(other?.number)) ? await db.query(
        `SELECT 1 FROM agent_step s JOIN agent_run a ON a.id = s.run_id
         WHERE a.owner = $1 AND a.deleted_at IS NULL AND a.id = $2 AND s.number = $3 AND a.batch_id <> $4 AND s.outcome = 'done'
           AND s.operation = $5 AND s.arguments = $6::jsonb AND jsonb_path_exists(s.view, '$.runs[*].steps')`,
        [res.locals.user, other.run, other.number, found.batch, found.operation, JSON.stringify(found.parameters)])
        : { rows: [] };
      if (!rows.length) {
        return void res.status(409).json({ error: 'Validated needs the same analysis, with a result, on another batch' });
      }
      rests = [other.run, other.number];
    }
    await db.query(
      `INSERT INTO discovery_status (run_id, number, status, set_by, other_run_id, other_number)
       VALUES ($1, $2, $3, $4, $5, $6)`, [found.run, found.number, status, res.locals.user, ...rests]);
    res.locals.auditDetail = { ...res.locals.auditDetail, status };
    res.json({ ok: true });
  });

  return router;
}

module.exports = { agentLedgerRouter, STATUSES };
