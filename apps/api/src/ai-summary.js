// A model writes a short case summary and timeline of one synthetic patient, on request (ND-58, plan 22).
// The reply is held in this process's memory until its owner reads it once: the job row never holds the text.
const express = require('express');
const { randomUUID } = require('node:crypto');
const { summaryPayload, checkSummary } = require('../../../packages/core/ai/summary.js');
const { askModel } = require('./ai-provider.js');
const { readSettings } = require('./ai-settings.js');
const { writeAudit } = require('./audit.js');
const { getBatch } = require('./batches.js');
const { readElements, readPoints } = require('./elements.js');
const { addJob } = require('./jobs.js');

// Demo wording, not approved by the content owner (ND-6).
const SYSTEM_PROMPT = `You describe what is recorded for one patient. You get events only: ref, class, name, value, flag and day, counted from the first record (null when the date is unknown).
Write a short case summary and a timeline. Each "text" is one sentence, and "refs" lists the events it rests on.
Say only what is recorded: no diagnosis, advice or cause that is not there, and no calendar dates. Say when a date is unknown.
Reply with one JSON object and nothing else:
{"summary": [{"text": "up to 300 characters", "refs": [ref, ...]}], "timeline": [the same shape, up to 40 entries]}
At most 12 summary sentences.`;
const STRICTER = `${SYSTEM_PROMPT}\nYour last reply was refused. Send only the JSON object, one sentence per "text", each with refs you were given.`;

const MOST_HELD = 20;
const held = new Map(); // key -> { user, result }

async function planOf(db, batch, patient) {
  const points = await readPoints(db, batch, patient);
  const elements = await readElements(db, batch, { patient });
  try {
    return summaryPayload({ points, elements });
  } catch {
    return null;
  }
}

// params: { batch, patient, user, key }. One chunk is one call, plus one retry when the reply is refused.
const aiSummaryJob = (fetchImpl) => ({
  total: () => 1,
  chunk: async (_i, p, _soFar, db) => {
    const settings = await readSettings(db);
    if (!settings.enabled) return { ok: false, error: 'AI is off' };
    const plan = await planOf(db, p.batch, p.patient);
    if (!plan) return { ok: false, error: 'No coded events to summarise' };
    const { provider, model } = settings;
    // The call is written down before it is made: no line, no call.
    const record = (outcome, status) => writeAudit(db, { user: p.user, method: 'CALL', route: 'ai-summary',
      status, address: null, detail: { batch: p.batch, patient: p.patient, provider, model, outcome } });
    for (const [attempt, system] of [SYSTEM_PROMPT, STRICTER].entries()) {
      await record(attempt ? 'sending again' : 'sending', 102);
      let text;
      try {
        text = await askModel(settings, { system, user: JSON.stringify(plan.payload), maxTokens: 6000 }, fetchImpl);
      } catch (error) {
        await record('call failed', 502);
        return { ok: false, error: error.message };
      }
      const checked = checkSummary(text, plan.sent);
      await record(checked ? 'reply accepted' : 'reply refused', checked ? 200 : 502);
      if (!checked) continue;
      const cited = new Set([...checked.summary, ...checked.timeline].flatMap((s) => s.refs));
      held.set(p.key, { user: p.user, result: { label: 'unverified', provider, model, leftOut: plan.leftOut,
        ...checked, sources: plan.sent.filter((s) => cited.has(s.ref)) } });
      if (held.size > MOST_HELD) held.delete(held.keys().next().value);
      return { ok: true };
    }
    return { ok: false, error: 'A reply was refused twice; no summary was made' };
  },
  result: (soFar) => soFar,
});

function summaryRouter(db) {
  const router = express.Router();
  const route = '/api/batches/:batch/patients/:patient/summary';
  const isReady = ({ enabled, apiKey, model }) => !!(enabled && apiKey && model);

  // Only the owner of a synthetic batch; anyone else, and any real data, gets "not found" (ND-58).
  async function owned(req, res) {
    const { batch: id, patient } = req.params;
    const batch = /^[1-9]\d{0,17}$/.test(id) ? await getBatch(db, id) : null;
    if (!batch || batch.owner !== res.locals.user || batch.state !== 'complete' || batch.data_kind !== 'synthetic') {
      res.status(404).json({ error: 'No such batch' });
      return null;
    }
    res.locals.auditDetail = { batch: batch.id, patient };
    return { batch: batch.id, patient };
  }

  // What would be sent, said before sending (R10). Nothing is sent by asking this.
  router.get(route, async (req, res) => {
    const found = await owned(req, res);
    if (!found) return;
    const settings = await readSettings(db);
    const plan = await planOf(db, found.batch, found.patient);
    res.json({ ready: isReady(settings), model: settings.model, events: plan?.sent.length ?? 0,
      leftOut: plan?.leftOut ?? 0,
      characters: plan ? SYSTEM_PROMPT.length + JSON.stringify(plan.payload).length : 0 });
  });

  router.post(route, express.json({ limit: '1kb' }), async (req, res) => {
    const found = await owned(req, res);
    if (!found) return;
    if (req.body?.confirm !== true) return void res.status(400).json({ error: 'Confirm what is sent first' });
    if (!isReady(await readSettings(db))) return void res.status(409).json({ error: 'AI is off or not set up' });
    const key = randomUUID();
    const job = await addJob(db, res.locals.user, 'ai-summary', { ...found, user: res.locals.user, key });
    res.locals.auditDetail = { ...found, job };
    res.status(202).json({ job, key });
  });

  // Read once, then forgotten.
  router.get(`${route}/:key`, async (req, res) => {
    if (!(await owned(req, res))) return;
    const kept = held.get(req.params.key);
    if (kept?.user !== res.locals.user) return void res.status(404).json({ error: 'The summary is no longer held; ask again' });
    held.delete(req.params.key);
    res.json(kept.result);
  });

  return router;
}

module.exports = { summaryRouter, aiSummaryJob };
