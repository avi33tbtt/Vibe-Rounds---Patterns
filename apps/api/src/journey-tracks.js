// Suggested exploration tracks for one synthetic patient (plan section 26, ND-62). One job per ask. The reply is
// held in this process's memory until read once; tracks are not stored.
const express = require('express');
const { randomUUID } = require('node:crypto');
const { checkTracks, tracksPrompt, MOST_ASKED, MOST_PER_PATIENT } = require('../../../packages/core/journey/tracks.js');
const { checkTyped, chatPayload } = require('../../../packages/core/journey/chat.js');
const { askModel } = require('./ai-provider.js');
const { readSettings } = require('./ai-settings.js');
const { writeAudit } = require('./audit.js');
const { addJob } = require('./jobs.js');
const { planOf } = require('./journey-build.js');
const { ownedPatient } = require('./journey-gantt.js');
const { hashOf, readJourney } = require('./journey-store.js');

const MOST_HELD = 20;
const held = new Map(); // key -> { user, shown, result }

const hold = (key, entry) => {
  held.set(key, entry);
  if (held.size > MOST_HELD) held.delete(held.keys().next().value);
};

async function contextOf(db, batch, patient) {
  const plan = await planOf(db, batch, patient);
  const saved = await readJourney(db, batch, patient);
  if (!saved) return { error: 'Make the journey first' };
  if (!plan || hashOf(plan) !== saved.inputHash) return { error: 'The journey is out of date: rebuild it first' };
  return { ...chatPayload({ plan, sections: saved.sections }), sent: plan.sent };
}

// params: { batch, patient, user, key }. One call, plus one retry when the reply is refused.
const journeyTracksJob = (fetchImpl) => ({
  total: () => 1,
  chunk: async (_i, p, _soFar, db) => {
    const entry = held.get(p.key);
    if (!entry?.shown) return { ok: false, error: 'The request is no longer held; ask again' };
    const settings = await readSettings(db);
    if (!settings.enabled) return { ok: false, error: 'AI is off' };
    const { sent, error, ...context } = await contextOf(db, p.batch, p.patient);
    if (error) return { ok: false, error };
    const { provider, model } = settings;
    const record = (outcome, status) => writeAudit(db, { user: p.user, method: 'CALL', route: 'ai-tracks',
      status, address: null, detail: { batch: p.batch, patient: p.patient, provider, model, outcome } });
    const most = Math.min(MOST_ASKED, MOST_PER_PATIENT - entry.shown.length);
    const user = JSON.stringify({ ...context, shown: entry.shown });
    for (const again of [false, true]) {
      await record(again ? 'sending again' : 'sending', 102);
      let text;
      try {
        text = await askModel(settings, { system: tracksPrompt(most, again), user, maxTokens: 3000 }, fetchImpl);
      } catch (failure) {
        await record('call failed', 502);
        return { ok: false, error: failure.message };
      }
      const tracks = checkTracks(text, context.events, entry.shown, most);
      await record(tracks ? 'reply accepted' : 'reply refused', tracks ? 200 : 502);
      if (!tracks) continue;
      // Each ref becomes the element it stands for, which is what a run takes.
      const elementOf = (ref) => {
        const { system, code, meaning } = sent[ref - 1];
        return { system, code, meaning };
      };
      hold(p.key, { user: p.user, result: { label: 'unverified', model,
        tracks: tracks.map(({ refs, ...t }) => ({ ...t, elements: refs.map(elementOf) })) } });
      return { ok: true };
    }
    return { ok: false, error: 'A reply was refused twice; no track was suggested' };
  },
  result: (soFar) => soFar,
});

// Synthetic data of the owner only; answers "not found" otherwise.
async function ownedSynthetic(db, req, res) {
  const found = await ownedPatient(db, req, res);
  if (!found) return null;
  if (found.batch.data_kind !== 'synthetic') {
    res.status(404).json({ error: 'No such batch' });
    return null;
  }
  return { batch: found.batch.id, patient: found.patient };
}

function journeyTracksRouter(db) {
  const router = express.Router();
  const route = '/api/batches/:batch/patients/:patient/tracks';

  router.post(route, express.json({ limit: '8kb' }), async (req, res) => {
    const found = await ownedSynthetic(db, req, res);
    if (!found) return;
    const { confirm, shown = [] } = req.body ?? {};
    if (confirm !== true) return void res.status(400).json({ error: 'Confirm what is sent first' });
    // Titles come back from the page, so they are checked as typed text is.
    if (!Array.isArray(shown) || shown.length >= MOST_PER_PATIENT
      || !shown.every((title) => !checkTyped({ question: title }, [found.patient]).error)) {
      return void res.status(400).json({ error: `At most ${MOST_PER_PATIENT} tracks for one patient` });
    }
    const { enabled, apiKey, model } = await readSettings(db);
    if (!(enabled && apiKey && model)) return void res.status(409).json({ error: 'AI is off or not set up' });
    const { error } = await contextOf(db, found.batch, found.patient);
    if (error) return void res.status(409).json({ error });
    const key = randomUUID();
    hold(key, { user: res.locals.user, shown });
    const job = await addJob(db, res.locals.user, 'ai-tracks', { ...found, user: res.locals.user, key });
    res.locals.auditDetail = { ...found, job };
    res.status(202).json({ job, key });
  });

  router.get(`${route}/:key`, async (req, res) => {
    if (!(await ownedSynthetic(db, req, res))) return;
    const kept = held.get(req.params.key);
    if (kept?.user !== res.locals.user || !kept.result) return void res.status(404).json({ error: 'The tracks are no longer held; ask again' });
    held.delete(req.params.key);
    res.json(kept.result);
  });

  return router;
}

module.exports = { journeyTracksRouter, journeyTracksJob, ownedSynthetic };
