// The agent loop (row P17.6, ND-47): inspect, propose questions, then one checked operation at a time until the
// model finishes or a limit is reached. Also the routes that show what would be sent and start a confirmed run.
const { setTimeout: sleep } = require('node:timers/promises');
const express = require('express');
const loop = require('../../../packages/core/agent/loop.js');
const { planOperation } = require('../../../packages/core/agent/operations.js');
const { checkStep } = require('../../../packages/core/agent/step.js');
const { viewElements, viewRun } = require('../../../packages/core/agent/view.js');
const { inspectStep, namesOf, workThrough } = require('./agent-inspect.js');
const { createRun, readSteps } = require('./agent-run.js');
const { askModel } = require('./ai-provider.js');
const { readSettings } = require('./ai-settings.js');
const { writeAudit } = require('./audit.js');
const { readElements } = require('./elements.js');

const { PROMPTS, LIMITS, DEFAULT_OBJECTIVE, checkQuestions, usedBy, payloadOf } = loop;
const isReady = ({ enabled, apiKey, model }) => !!(enabled && apiKey && model);

// Waits before the second and third try of a call that failed for a passing reason.
const RETRY_WAITS = [2000, 8000];

const finished = (reason, calls = 0) => ({ outcome: 'finished', reason, calls });
const refused = (reason, operation) => ({ outcome: 'refused', operation, reason, calls: 1 });

// Group sizes the model has already been given in this run.
const shownIn = (steps) => steps.flatMap((s) => [s.view?.population, ...(s.view?.runs ?? [])])
  .filter((v) => v?.steps).map((v) => v.patients);

// The discovery a run follows up, as the model may read it, with the group sizes of every run before this one:
// the model has seen those, so a new group within 1 to 4 of one of them is withheld too.
async function earlier(db, run) {
  const shown = [];
  let found;
  let { followRun, followNumber } = run;
  while (followRun) {
    const steps = await readSteps(db, followRun);
    shown.push(...shownIn(steps));
    if (!found) {
      const saved = steps.find((s) => s.number === followNumber);
      const from = steps.find((s) => s.number === saved.arguments.step);
      found = { question: saved.arguments.question, note: saved.arguments.note,
        operation: from.operation, arguments: from.arguments, result: from.view };
    }
    const { rows: [up] } = await db.query(
      'SELECT follow_run AS "followRun", follow_number AS "followNumber" FROM agent_run WHERE id = $1', [followRun]);
    ({ followRun, followNumber } = up);
  }
  return { found, shown };
}

// What one accepted reply does. Returns the step to store.
async function carryOut(db, run, steps, { operation, arguments: args, reason }, before) {
  const elements = await readElements(db, run.batch);
  const plan = planOperation({ operation, arguments: args }, elements);
  if (plan.refused) return refused(plan.refused, operation);
  const done = (view) => ({ outcome: 'done', operation, arguments: args, reason, view, calls: 1 });
  const names = namesOf(elements);
  if (plan.list) return done(viewElements(elements, names, plan.list));
  if (plan.save) {
    const from = steps.find((s) => s.number === plan.save.step && s.outcome === 'done' && s.view?.runs?.some((r) => r.steps));
    return from ? done({ saved: true }) : refused('step must be an earlier operation step with a result', operation);
  }
  // Checked against earlier steps only: the two sides of a comparison never overlap, so neither gives the other away.
  const shown = [...before, ...shownIn(steps)];
  const runs = [];
  for (const planned of plan.runs) runs.push(viewRun(await workThrough(db, run, planned), names, [...shown]));
  return done({ runs });
}

// takeStep for agentRunJob: (run, steps, db) -> the next step.
const agentStep = (fetchImpl, wait = sleep) => async (run, steps, db) => {
  if (!steps.length) return inspectStep(db, run);
  if (steps[0].view.population.withheld) return finished('The batch is too small to analyse');
  const used = usedBy(steps);
  if (used.calls >= LIMITS.calls) return finished(`The limit of ${LIMITS.calls} model calls was reached`);
  if (used.operations >= LIMITS.operations) return finished(`The limit of ${LIMITS.operations} operations was reached`);
  const settings = await readSettings(db);
  // Thrown, not stored: the run fails here and can be resumed once AI is set as it was confirmed.
  if (!isReady(settings) || settings.provider !== run.provider || settings.model !== run.model) {
    throw Object.assign(new Error('AI is off, or is no longer the provider and model confirmed for this run'), { safe: true });
  }
  // Questions are optional and asked for once: an unusable reply must not use up the run.
  const proposing = !steps.some((s) => s.operation === 'propose');
  // The call is written down before it is made: no line, no call.
  const record = (outcome, status) => writeAudit(db, { user: run.owner, method: 'CALL', route: 'agent-step', status,
    address: null, detail: { agentRun: run.id, step: steps.length + 1, provider: run.provider, model: run.model, outcome } });
  const { found, shown } = await earlier(db, run);
  // Every try is logged and counted against the limit of model calls.
  let reply;
  let tries = 0;
  while (reply === undefined) {
    await record('sending', 102);
    tries += 1;
    try {
      reply = await askModel(settings, { system: PROMPTS[proposing ? 'questions' : 'step'],
        user: JSON.stringify(payloadOf(run.objective, steps, found)), maxTokens: 1500 }, fetchImpl);
    } catch (error) {
      await record('call failed', 502);
      if (!error.retry || tries > RETRY_WAITS.length || used.calls + tries >= LIMITS.calls) throw error;
      await wait(RETRY_WAITS[tries - 1]);
    }
  }
  let step;
  if (proposing) {
    const questions = checkQuestions(reply);
    step = questions
      ? { outcome: 'done', operation: 'propose', reason: 'Questions proposed by the model, unverified', view: { questions }, calls: 1 }
      : refused('Reply with {"questions": [1 to 5 short questions]} only', 'propose');
  } else {
    const checked = checkStep(reply);
    if (checked.refused) step = refused(checked.refused);
    else if (checked.step.action === 'finish') step = finished(checked.step.reason, 1);
    else step = await carryOut(db, run, steps, checked.step, shown);
  }
  await record(`${step.operation ?? 'finish'}: ${step.outcome}`, step.outcome === 'refused' ? 502 : 200);
  return { ...step, calls: tries };
};

// Body to start: { objective?, mode?: 'step' | 'auto', followUp?: { run, number }, confirm: { provider, model } }, the two as the plan
// showed them. followUp names one of the owner's saved discoveries on this batch; the same limits apply.
function agentStartRouter(db) {
  const router = express.Router();

  // The owner's complete batch, or null once the 404 is sent.
  async function load(req, res) {
    const { batch } = req.params;
    const { rows } = /^[1-9]\d{0,17}$/.test(batch) ? await db.query(
      `SELECT 1 FROM batch WHERE id = $1 AND owner = $2 AND state = 'complete'`, [batch, res.locals.user]) : { rows: [] };
    if (!rows.length) return void res.status(404).json({ error: 'No such batch' });
    res.locals.auditDetail = { batch };
    return batch;
  }

  // Nothing is sent by asking this.
  router.get('/api/batches/:batch/agent-plan', async (req, res) => {
    if (!(await load(req, res))) return;
    const settings = await readSettings(db);
    res.json({
      ready: isReady(settings), provider: settings.provider, model: settings.model, limits: LIMITS,
      objective: DEFAULT_OBJECTIVE, promptCharacters: PROMPTS.step.length,
      sends: ['Your objective', 'Element codes and their names', 'Counts and shares, with groups under 5 hidden',
        'Counts of gaps in the data', 'The steps already taken and their results'],
      neverSends: ['Patient rows or ids', 'Record dates (only years)'],
    });
  });

  router.post('/api/batches/:batch/agent-runs', express.json({ limit: '4kb' }), async (req, res) => {
    const batch = await load(req, res);
    if (!batch) return;
    const settings = await readSettings(db);
    if (!isReady(settings)) return void res.status(409).json({ error: 'AI is off or not set up' });
    const { objective = DEFAULT_OBJECTIVE, confirm, followUp, mode = 'auto' } = req.body ?? {};
    if (!['step', 'auto'].includes(mode)) return void res.status(400).json({ error: 'Mode is step or auto' });
    if (typeof objective !== 'string' || !objective.trim() || objective.length > 500) {
      return void res.status(400).json({ error: 'The objective needs 1 to 500 characters' });
    }
    if (confirm?.provider !== settings.provider || confirm?.model !== settings.model) {
      return void res.status(409).json({ error: 'Confirm the provider and model that will be used' });
    }
    let follow = null;
    if (followUp !== undefined) {
      const whole = (v) => /^[1-9]\d{0,8}$/.test(String(v));
      const { rows } = whole(followUp?.run) && whole(followUp?.number) ? await db.query(
        `SELECT 1 FROM agent_step s JOIN agent_run a ON a.id = s.run_id WHERE a.owner = $1 AND a.deleted_at IS NULL AND a.batch_id = $2
           AND a.id = $3 AND s.number = $4 AND s.operation = 'save_discovery' AND s.outcome = 'done'`,
        [res.locals.user, batch, followUp.run, followUp.number]) : { rows: [] };
      if (!rows.length) return void res.status(404).json({ error: 'No such discovery' });
      follow = { run: followUp.run, number: followUp.number };
    }
    const made = await createRun(db, res.locals.user, batch, objective.trim(), settings, follow, mode === 'step');
    res.locals.auditDetail = { batch, agentRun: made.id, job: made.job,
      ...(follow && { follows: `${follow.run}.${follow.number}` }) };
    res.status(202).json(made);
  });

  return router;
}

module.exports = { agentStep, agentStartRouter };
