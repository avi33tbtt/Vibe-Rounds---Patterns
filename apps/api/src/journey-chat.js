// Chat about one saved journey, or several compared (plan sections 24 and 25, ND-60). One job per question. The typed text and the reply
// are held in this process's memory only: the job row never holds them, and the reply is read once.
const express = require('express');
const { randomUUID } = require('node:crypto');
const { checkTyped, checkAnswer, chatPrompt, chatPayload, comparePayload } = require('../../../packages/core/journey/chat.js');
const { askModel } = require('./ai-provider.js');
const { readSettings } = require('./ai-settings.js');
const { writeAudit } = require('./audit.js');
const { addJob } = require('./jobs.js');
const { planOf } = require('./journey-build.js');
const { chosen, ownedBatch } = require('./journey-compare.js');
const { ownedPatient } = require('./journey-gantt.js');
const { hashOf, readJourney } = require('./journey-store.js');

const MOST_HELD = 20;
const MOST_COMPARED = 6;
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
  return { ...chatPayload({ plan, sections: saved.sections }), sent: plan.sent, patient };
}

// One patient ({ patient }), or those compared ({ patients }).
async function gather(db, { batch, patient, patients }) {
  if (!patients) {
    const { patient: _id, ...one } = await contextOf(db, batch, patient);
    return one;
  }
  const contexts = [];
  for (const each of patients) {
    const context = await contextOf(db, batch, each);
    if (context.error) return context;
    contexts.push(context);
  }
  return comparePayload(contexts);
}

// params: { batch, patient or patients, user, key }. One call, plus one retry when the reply is refused.
const journeyChatJob = (fetchImpl) => ({
  total: () => 1,
  chunk: async (_i, p, _soFar, db) => {
    const entry = held.get(p.key);
    if (!entry?.typed) return { ok: false, error: 'The question is no longer held; ask again' };
    const settings = await readSettings(db);
    if (!settings.enabled) return { ok: false, error: 'AI is off' };
    const { sent, error, ...context } = await gather(db, p);
    if (error) return { ok: false, error };
    const { provider, model } = settings;
    // Written down before it is made: no line, no call.
    const record = (outcome, status) => writeAudit(db, { user: p.user, method: 'CALL', route: 'ai-journey-chat',
      status, address: null, detail: { batch: p.batch, patient: p.patient ?? p.patients, provider, model, outcome } });
    const user = JSON.stringify({ ...context, ...entry.typed });
    for (const again of [false, true]) {
      await record(again ? 'sending again' : 'sending', 102);
      let text;
      try {
        text = await askModel(settings, { system: chatPrompt(again, !!p.patients), user, maxTokens: 3000 }, fetchImpl);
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

  // who: { batch, patient } or { batch, patients }.
  async function ask(req, res, who) {
    if (req.body?.confirm !== true) return void res.status(400).json({ error: 'Confirm what is sent first' });
    const typed = checkTyped(req.body, who.patients ?? [who.patient]);
    if (typed.error) return void res.status(400).json({ error: typed.error });
    const { enabled, apiKey, model } = await readSettings(db);
    if (!(enabled && apiKey && model)) return void res.status(409).json({ error: 'AI is off or not set up' });
    const { error } = await gather(db, who);
    if (error) return void res.status(409).json({ error });
    const key = randomUUID();
    hold(key, { user: res.locals.user, typed });
    const job = await addJob(db, res.locals.user, 'ai-journey-chat', { ...who, user: res.locals.user, key });
    res.locals.auditDetail = { ...who, job };
    res.status(202).json({ job, key });
  }

  // Read once, then forgotten.
  function read(req, res) {
    const kept = held.get(req.params.key);
    if (kept?.user !== res.locals.user || !kept.result) return void res.status(404).json({ error: 'The reply is no longer held; ask again' });
    held.delete(req.params.key);
    res.json(kept.result);
  }

  const body = express.json({ limit: '32kb' });
  router.post(route, body, async (req, res) => {
    const found = await owned(req, res);
    if (found) await ask(req, res, found);
  });
  router.get(`${route}/:key`, async (req, res) => {
    if (await owned(req, res)) read(req, res);
  });

  const compared = '/api/batches/:batch/journeys/chat';
  router.post(compared, body, async (req, res) => {
    const batch = await ownedBatch(db, req, res);
    if (!batch) return;
    const patients = req.body?.patients;
    if (!chosen(patients, MOST_COMPARED) || patients.length < 2) {
      return void res.status(400).json({ error: `Choose 2 to ${MOST_COMPARED} patients to ask about` });
    }
    await ask(req, res, { batch: batch.id, patients });
  });
  router.get(`${compared}/:key`, async (req, res) => {
    if (await ownedBatch(db, req, res)) read(req, res);
  });

  return router;
}

module.exports = { journeyChatRouter, journeyChatJob };
