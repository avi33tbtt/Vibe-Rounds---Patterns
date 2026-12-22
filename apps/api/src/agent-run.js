// Agent run records and the job that works through them (row P17.4, ND-47). Every step is stored as it is taken, so
// a job that is cancelled, fails or is restarted carries on after the last stored step. Owner only.
const express = require('express');
const { addJob, cancelJob, getJob } = require('./jobs.js');

// The inspection, one step for each of at most 15 model calls, and the closing step (demo values, ND-6).
const MOST_STEPS = 17;

async function createRun(db, owner, batch, objective, { provider = null, model = null } = {}, follow = null, one = false) {
  const { rows: [{ id }] } = await db.query(
    `INSERT INTO agent_run (owner, batch_id, objective, provider, model, follow_run, follow_number)
     VALUES ($1, $2, $3, $4, $5, $6, $7) RETURNING id`,
    [owner, batch, objective, provider, model, follow?.run ?? null, follow?.number ?? null]);
  const job = await addJob(db, owner, 'agent-run', { batch, run: id, ...(one && { one }) });
  await db.query('UPDATE agent_run SET job_id = $2 WHERE id = $1', [id, job]);
  return { id, job };
}

const readSteps = async (db, run) => (await db.query(
  `SELECT number, operation, arguments, reason, outcome, view, calls, created_at AS "createdAt"
   FROM agent_step WHERE run_id = $1 ORDER BY number`, [run])).rows;

const over = (steps) => steps.length >= MOST_STEPS || steps.some((s) => s.outcome === 'finished');

// A job that ended before the run did (one step was asked for) leaves the run paused.
const stateOf = (job, steps) => (job?.state === 'done' && !over(steps) ? 'paused' : job?.state ?? null);

// takeStep(run, steps, db) returns the next step: { outcome, operation, arguments, reason, view, calls }.
// One chunk is one step. params: { batch, run, one? }; with one the job takes a single step.
const agentRunJob = (takeStep) => ({
  total: (p) => (p?.one ? 1 : MOST_STEPS),
  chunk: async (_index, p, _soFar, db) => {
    const { rows: [run] } = await db.query(
      `SELECT id, owner, batch_id AS batch, objective, provider, model, follow_run AS "followRun",
         follow_number AS "followNumber" FROM agent_run WHERE id = $1 AND batch_id = $2`, [p.run, p.batch]);
    if (!run) throw new Error('No such run');
    const steps = await readSteps(db, run.id);
    if (over(steps)) return null;
    const step = await takeStep(run, steps, db);
    // The number is the key: a step already taken by another worker is not stored twice.
    await db.query(
      `INSERT INTO agent_step (run_id, number, operation, arguments, reason, outcome, view, calls)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8) ON CONFLICT (run_id, number) DO NOTHING`,
      [run.id, steps.length + 1, step.operation ?? null, JSON.stringify(step.arguments ?? {}), step.reason ?? '',
        step.outcome, step.view ? JSON.stringify(step.view) : null, step.calls ?? 0]);
    return null;
  },
  result: (_state, p) => ({ batch: p.batch, run: p.run }),
});

const RUN = `SELECT id, batch_id AS batch, objective, provider, model, job_id AS job, created_at AS "createdAt",
  follow_run AS "followRun", follow_number AS "followNumber" FROM agent_run`;

function agentRunRouter(db) {
  const router = express.Router();

  // The owner's run, or null once the 404 is sent.
  async function load(req, res) {
    const { id } = req.params;
    const { rows: [run] } = /^[1-9]\d{0,17}$/.test(id)
      ? await db.query(`${RUN} WHERE id = $1 AND owner = $2 AND deleted_at IS NULL`, [id, res.locals.user]) : { rows: [] };
    if (!run) return void res.status(404).json({ error: 'No such run' });
    res.locals.auditDetail = { batch: run.batch, agentRun: run.id };
    const job = await getJob(db, run.job, res.locals.user);
    return { ...run, state: stateOf(job, await readSteps(db, run.id)), error: job?.error ?? null };
  }

  router.get('/api/batches/:batch/agent-runs', async (req, res) => {
    const { batch } = req.params;
    const { rows } = /^[1-9]\d{0,17}$/.test(batch) ? await db.query(
      `${RUN} WHERE owner = $1 AND batch_id = $2 AND deleted_at IS NULL ORDER BY id DESC LIMIT 100`, [res.locals.user, batch]) : { rows: [] };
    res.locals.auditDetail = { batch };
    res.json({ runs: rows });
  });

  router.get('/api/agent-runs/:id', async (req, res) => {
    const run = await load(req, res);
    if (run) res.json({ ...run, steps: await readSteps(db, run.id) });
  });

  router.post('/api/agent-runs/:id/cancel', async (req, res) => {
    const run = await load(req, res);
    if (!run) return;
    if (!(await cancelJob(db, run.job, res.locals.user))) return void res.status(409).json({ error: 'The run is not going' });
    res.json({ ok: true });
  });

  // Hides the run and what it saved. A run that is still going is cancelled first.
  router.post('/api/agent-runs/:id/delete', async (req, res) => {
    const run = await load(req, res);
    if (!run) return;
    await cancelJob(db, run.job, res.locals.user);
    await db.query('UPDATE agent_run SET deleted_at = now(), deleted_by = $2 WHERE id = $1', [run.id, res.locals.user]);
    res.json({ ok: true });
  });

  // Only a paused, cancelled or failed run, on a batch that is still there. Body { step: true } takes one step.
  router.post('/api/agent-runs/:id/resume', express.json({ limit: '1kb' }), async (req, res) => {
    const run = await load(req, res);
    if (!run) return;
    const { rows: there } = await db.query(
      `SELECT 1 FROM batch WHERE id = $1 AND owner = $2 AND state = 'complete'`, [run.batch, res.locals.user]);
    if (!there.length || !['paused', 'cancelled', 'failed'].includes(run.state) || over(await readSteps(db, run.id))) {
      return void res.status(409).json({ error: 'This run cannot be resumed' });
    }
    const job = await addJob(db, res.locals.user, 'agent-run', { batch: run.batch, run: run.id,
      ...(req.body?.step === true && { one: true }) });
    // Two resumes at once: only one job takes the run, the other is cancelled before it starts.
    const { rowCount } = await db.query('UPDATE agent_run SET job_id = $2 WHERE id = $1 AND job_id = $3', [run.id, job, run.job]);
    if (!rowCount) {
      await cancelJob(db, job, res.locals.user);
      return void res.status(409).json({ error: 'This run cannot be resumed' });
    }
    res.status(202).json({ job });
  });

  return router;
}

module.exports = { agentRunRouter, agentRunJob, createRun, readSteps, stateOf, MOST_STEPS };
