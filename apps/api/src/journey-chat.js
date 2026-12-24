// Chat about a saved journey (plan section 24, ND-60). One job per question. The typed text and the reply
// are held in this process's memory only: the job row never holds them, and the reply is read once.
const express = require('express');
const { randomUUID } = require('node:crypto');
const { checkTyped, checkAnswer, chatPrompt, chatPayload } = require('../../../packages/core/journey/chat.js');
const { askModel } = require('./ai-provider.js');
const { readSettings } = require('./ai-settings.js');
const { writeAudit } = require('./audit.js');
const { addJob } = require('./jobs.js');
const { planOf } = require('./journey-build.js');
const { ownedPatient } = require('./journey-gantt.js');
const { hashOf, readJourney } = require('./journey-store.js');

const MOST_HELD = 20;
const held = new Map(); // key -> { user, typed, result }

const hold = (key, entry) => {
  held.set(key, entry);
  if (held.size > MOST_HELD) held.delete(held.keys().next().value);
};

// What goes with the question, or { error }.
async function contextOf(db, batch, patient) {
  const plan = await planOf(db, batch, patient);
  const saved = await readJourney(db, batch, patient);
  if (!saved) return { error: 'Make the journey first' };
  if (!plan || hashOf(plan) !== saved.inputHash) return { error: 'The journey is out of date: rebuild it first' };
  return { ...chatPayload({ plan, sections: saved.sections }), sent: plan.sent };
}

// params: { batch, patient, user, key }. One call, plus one retry when the reply is refused.
const journeyChatJob = (fetchImpl) => ({
  total: () => 1,
  chunk: async (_i, p, _soFar, db) => {
    const entry = held.get(p.key);
    if (!entry?.typed) return { ok: false, error: 'The question is no longer held; ask again' };
    const settings = await readSettings(db);
    if (!settings.enabled) return { ok: false, error: 'AI is off' };
    const { sent, error, ...context } = await contextOf(db, p.batch, p.patient);
    if (error) return { ok: false, error };
    const { provider, model } = settings;
    // Written down before it is made: no line, no call.
    const record = (outcome, status) => writeAudit(db, { user: p.user, method: 'CALL', route: 'ai-journey-chat',
      status, address: null, detail: { batch: p.batch, patient: p.patient, provider, model, outcome } });
    const user = JSON.stringify({ ...context, ...entry.typed });
    for (const again of [false, true]) {
      await record(again ? 'sending again' : 'sending', 102);
      let text;
      try {
        text = await askModel(settings, { system: chatPrompt(again), user, maxTokens: 3000 }, fetchImpl);
      } catch (failure) {
        await record('call failed', 502);
        return { ok: false, error: failure.message };
      }
      const answer = checkAnswer(text, context.events);
      await record(answer ? 'reply accepted' : 'reply refused', answer ? 200 : 502);
      if (!answer) continue;
      const cited = new Set(answer.flatMap((s) => s.refs));
      hold(p.key, { user: p.user, result: { label: 'unverified', model, answer,
        sources: sent.filter((s) => cited.has(s.ref)) } });
      return { ok: true };
    }
    return { ok: false, error: 'A reply was refused twice; nothing is shown' };
  },
  result: (soFar) => soFar,
});

function journeyChatRouter(db) {
  const router = express.Router();
  const route = '/api/batches/:batch/patients/:patient/journey/chat';

  // Synthetic data of the owner only (ND-60).
  async function owned(req, res) {
    const found = await ownedPatient(db, req, res);
    if (!found) return null;
    if (found.batch.data_kind !== 'synthetic') {
      res.status(404).json({ error: 'No such batch' });
      return null;
    }
    return { batch: found.batch.id, patient: found.patient };
  }

  router.post(route, express.json({ limit: '32kb' }), async (req, res) => {
    const found = await owned(req, res);
    if (!found) return;
    if (req.body?.confirm !== true) return void res.status(400).json({ error: 'Confirm what is sent first' });
    const typed = checkTyped(req.body, [found.patient]);
    if (typed.error) return void res.status(400).json({ error: typed.error });
    const { enabled, apiKey, model } = await readSettings(db);
    if (!(enabled && apiKey && model)) return void res.status(409).json({ error: 'AI is off or not set up' });
    const { error } = await contextOf(db, found.batch, found.patient);
    if (error) return void res.status(409).json({ error });
    const key = randomUUID();
    hold(key, { user: res.locals.user, typed });
    const job = await addJob(db, res.locals.user, 'ai-journey-chat', { ...found, user: res.locals.user, key });
    res.locals.auditDetail = { ...found, job };
    res.status(202).json({ job, key });
  });

  // Read once, then forgotten.
  router.get(`${route}/:key`, async (req, res) => {
    if (!(await owned(req, res))) return;
    const kept = held.get(req.params.key);
    if (kept?.user !== res.locals.user || !kept.result) return void res.status(404).json({ error: 'The reply is no longer held; ask again' });
    held.delete(req.params.key);
    res.json(kept.result);
  });

  return router;
}

module.exports = { journeyChatRouter, journeyChatJob };
