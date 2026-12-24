// Make, read and delete a model-made patient journey (plan section 24, ND-59, ND-61). One job, one chunk
// per section. The job row holds only which sections failed, never the text.
const express = require('express');
const { setTimeout: sleep } = require('node:timers/promises');
const { SECTIONS, checkSection, promptFor, storyPayload } = require('../../../packages/core/journey/story.js');
const { linksOfJourney } = require('../../../packages/core/journey/links.js');
const { askModel } = require('./ai-provider.js');
const { readSettings } = require('./ai-settings.js');
const { writeAudit } = require('./audit.js');
const { readElements, readPoints } = require('./elements.js');
const { addJob } = require('./jobs.js');
const { ownedPatient } = require('./journey-gantt.js');
const { deleteJourney, hashOf, listJourneys, readJourney, saveJourney } = require('./journey-store.js');
const { getBatch } = require('./batches.js');

const NAMES = Object.keys(SECTIONS);

async function planOf(db, batch, patient) {
  try {
    return storyPayload({ points: await readPoints(db, batch, patient), elements: await readElements(db, batch, { patient }) });
  } catch {
    return null;
  }
}

// The reasons the source file records, between two coded elements of this patient.
async function readReasons(db, batch, patient) {
  const { rows } = await db.query(
    `SELECT DISTINCT s.system AS "fromSystem", s.code AS "fromCode",
       coalesce(t.system, l.system) AS "toSystem", coalesce(t.code, l.code) AS "toCode"
     FROM record_link l
     JOIN element_record s ON s.batch_id = l.batch_id AND s.resource_type = l.resource_type
       AND s.resource_id = l.resource_id AND s.patient_id = l.patient_id
     LEFT JOIN element_record t ON t.batch_id = l.batch_id AND t.resource_type = l.target_type
       AND t.resource_id = l.target_id AND t.patient_id = l.patient_id
     WHERE l.batch_id = $1 AND l.patient_id = $2 AND l.link_type = 'reason'`, [batch, patient]);
  return rows.filter((r) => r.fromCode && r.toCode).map((r) => ({
    from: { system: r.fromSystem, code: r.fromCode }, to: { system: r.toSystem, code: r.toCode },
  }));
}

// A rate limit or a short outage gets one more try after this wait. A chunk stays well within the stale limit.
const PAUSE_MS = 20_000;

// One section: a call, one stricter call when the reply is refused, and one repeat after a passing failure.
async function ask(name, plan, settings, record, fetchImpl, pause) {
  let again = false;
  let waited = false;
  for (;;) {
    await record(`sending ${name}`, 102);
    let text;
    try {
      text = await askModel(settings, { system: promptFor(name, again), user: JSON.stringify(plan.payload), maxTokens: 6000 }, fetchImpl);
    } catch (error) {
      await record(`${name}: call failed`, 502);
      if (!error.retry || waited) return { error: error.message, stop: !error.retry };
      waited = true;
      await pause(PAUSE_MS);
      continue;
    }
    const data = checkSection(name, text, plan.payload.events);
    await record(`${name}: ${data ? 'reply accepted' : 'reply refused'}`, data ? 200 : 502);
    if (data) return { data };
    if (again) return { error: 'The reply was refused twice' };
    again = true;
  }
}

// params: { batch, patient, user, names }.
const journeyBuildJob = (fetchImpl, pause = sleep) => ({
  total: (p) => p.names.length,
  chunk: async (i, p, soFar, db) => {
    const state = soFar ?? { sections: {}, failed: [], error: null, hash: null };
    const settings = await readSettings(db);
    const plan = await planOf(db, p.batch, p.patient);
    if (!settings.enabled || !plan) state.error = settings.enabled ? 'No coded events' : 'AI is off';
    // A record changed while the job ran would leave the sections pointing at different events.
    else if (state.hash && state.hash !== hashOf(plan)) state.error = 'The records changed while the journey was made';
    if (!state.error) {
      state.hash = hashOf(plan);
      const { provider, model } = settings;
      // Written down before it is made: no line, no call.
      const record = (outcome, status) => writeAudit(db, { user: p.user, method: 'CALL', route: 'ai-journey',
        status, address: null, detail: { batch: p.batch, patient: p.patient, provider, model, outcome } });
      const reply = await ask(p.names[i], plan, settings, record, fetchImpl, pause);
      if (reply.data) state.sections[p.names[i]] = reply.data;
      else state.failed.push(p.names[i]);
      if (reply.stop) state.error = reply.error;
    }
    if (i === p.names.length - 1 && Object.keys(state.sections).length) {
      const before = await readJourney(db, p.batch, p.patient);
      // A section made alone joins the others only while they rest on the same events.
      const kept = p.names.length < NAMES.length && before?.inputHash === state.hash ? before.sections : {};
      const sections = { ...kept, ...state.sections };
      sections.links = linksOfJourney({ sent: plan.sent, reasons: await readReasons(db, p.batch, p.patient), sections });
      await saveJourney(db, p.batch, p.patient, { provider: settings.provider, model: settings.model, plan, sections });
      state.saved = true;
    }
    return state;
  },
  result: (s) => ({ ok: !!s.saved, failed: s.failed, error: s.saved ? null : s.error ?? 'No section could be made' }),
});

function journeyBuildRouter(db) {
  const router = express.Router();
  const route = '/api/batches/:batch/patients/:patient/journey';
  const isReady = ({ enabled, apiKey, model }) => !!(enabled && apiKey && model);

  // Synthetic data of the owner only (ND-59).
  async function owned(req, res) {
    const found = await ownedPatient(db, req, res);
    if (!found) return null;
    if (found.batch.data_kind !== 'synthetic') {
      res.status(404).json({ error: 'No such batch' });
      return null;
    }
    return { batch: found.batch.id, patient: found.patient };
  }

  router.get('/api/batches/:batch/journeys', async (req, res) => {
    const id = req.params.batch;
    const batch = /^[1-9]\d{0,17}$/.test(id) ? await getBatch(db, id) : null;
    if (!batch || batch.owner !== res.locals.user || batch.state !== 'complete') {
      return void res.status(404).json({ error: 'No such batch' });
    }
    res.locals.auditDetail = { batch: batch.id };
    res.json({ journeys: await listJourneys(db, batch.id) });
  });

  // The saved journey, whether it is out of date, and what making one would send.
  router.get(route, async (req, res) => {
    const found = await owned(req, res);
    if (!found) return;
    const settings = await readSettings(db);
    const plan = await planOf(db, found.batch, found.patient);
    const saved = await readJourney(db, found.batch, found.patient);
    const { inputHash, ...journey } = saved ?? {};
    res.json({
      journey: saved && { ...journey, stale: !plan || hashOf(plan) !== inputHash },
      check: { ready: isReady(settings), model: settings.model, events: plan?.sent.length ?? 0,
        leftOut: plan?.leftOut ?? 0, characters: plan ? JSON.stringify(plan.payload).length : 0, calls: NAMES.length },
    });
  });

  router.post(route, express.json({ limit: '1kb' }), async (req, res) => {
    const found = await owned(req, res);
    if (!found) return;
    const { confirm, only } = req.body ?? {};
    if (confirm !== true) return void res.status(400).json({ error: 'Confirm what is sent first' });
    if (only !== undefined && !NAMES.includes(only)) return void res.status(400).json({ error: 'No such section' });
    if (!isReady(await readSettings(db))) return void res.status(409).json({ error: 'AI is off or not set up' });
    const job = await addJob(db, res.locals.user, 'ai-journey',
      { ...found, user: res.locals.user, names: only ? [only] : NAMES });
    res.locals.auditDetail = { ...found, job };
    res.status(202).json({ job });
  });

  router.delete(route, async (req, res) => {
    const found = await owned(req, res);
    if (!found) return;
    if (!(await deleteJourney(db, found.batch, found.patient))) return void res.status(404).json({ error: 'No saved journey' });
    res.json({ ok: true });
  });

  return router;
}

module.exports = { journeyBuildRouter, journeyBuildJob, planOf };
