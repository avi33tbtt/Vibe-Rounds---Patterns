// Model labels for the ranked links of one finished co-occurrence count (ND-37). The app computes every
// number; labels hide and delete nothing. The result stays in the job, read by its owner only.
const express = require('express');
const { triagePayload, checkTriage, sendable, whole, PER_CALL } = require('../../../packages/core/ai/triage.js');
const { askModel } = require('./ai-provider.js');
const { readSettings } = require('./ai-settings.js');
const { writeAudit } = require('./audit.js');
const { addJob, getJob } = require('./jobs.js');
const { displayName } = require('./terminology.js');

const MAX_LINKS = 200;
const GAP = 0.1; // the Signal cut-off of the screen, a demo value (ND-34)

// Demo wording, not approved by the content owner (ND-6).
const SYSTEM_PROMPT = `You sort links between an element and others recorded in the same patients. You get codes, names and counts only.
Recorded together is not order or cause, and you never confirm a clinical claim.
Reply with one JSON object and nothing else, one entry for every id sent:
{"links": [{"id": 1, "label": "expected" | "possible artifact" | "worth a look", "reason": "up to 200 characters"}]}`;
const STRICTER = `${SYSTEM_PROMPT}\nYour last reply was refused. Send only the JSON object: no other words, no extra fields.`;

const key = (e) => `${e.system}|${e.code}`;
const gap = (e) => Math.abs(e.share - e.baseRate);

// The links to send, biggest gap first, and their names from loaded terminology only (never the source file).
async function planOf(db, result) {
  const ranked = result.elements.filter((e) => e.share !== null && e.baseRate !== null && gap(e) >= GAP - 1e-9)
    .sort((a, b) => gap(b) - gap(a) || key(a).localeCompare(key(b)));
  const fit = sendable(result.element) ? ranked.filter(whole) : [];
  const links = fit.slice(0, MAX_LINKS);
  const names = new Map();
  for (const e of [result.element, ...links]) {
    const name = await displayName(db, e.system, e.code);
    if (name) names.set(key(e), name);
  }
  const batches = Array.from({ length: Math.ceil(links.length / PER_CALL) }, (_, i) => links.slice(i * PER_CALL, (i + 1) * PER_CALL));
  const payloads = batches.map((part) => triagePayload({ element: result.element, links: part, names }));
  return { links, payloads, leftOut: ranked.length - links.length, unnamed: links.filter((e) => !names.has(key(e))).length };
}

const sourceResult = async (db, id, owner) => {
  const job = await getJob(db, id, owner);
  return job?.kind === 'co-occurrence' && job.state === 'done' ? job : null;
};

// params: { source, batch, user, calls }. One chunk is one call of up to PER_CALL links, plus one retry.
const aiTriageJob = (fetchImpl) => ({
  total: (p) => p.calls,
  chunk: async (index, p, soFar, db) => {
    const state = soFar ?? { links: [], error: null, stopped: false };
    if (state.stopped) return state;
    const stop = (error) => ({ ...state, error, stopped: true });
    const settings = await readSettings(db);
    if (!settings.enabled) return stop('AI is off');
    const source = await sourceResult(db, p.source, p.user);
    if (!source) return stop('The count is no longer there');
    const plan = await planOf(db, source.result);
    const payload = plan.payloads[index];
    const { provider, model } = settings;
    // The call is written down before it is made: no line, no call.
    const record = (outcome, status) => writeAudit(db, { user: p.user, method: 'CALL', route: 'ai-triage',
      status, address: null, detail: { source: p.source, part: index + 1, provider, model, outcome } });
    for (const [attempt, system] of [SYSTEM_PROMPT, STRICTER].entries()) {
      await record(attempt ? 'sending again' : 'sending', 102);
      let text;
      try {
        text = await askModel(settings, { system, user: JSON.stringify(payload), maxTokens: 3000 }, fetchImpl);
      } catch (error) {
        await record('call failed', 502);
        return stop(error.message); // earlier labels are kept, no further calls are made
      }
      const labels = checkTriage(text, payload.links.length);
      await record(labels ? 'reply accepted' : 'reply refused', labels ? 200 : 502);
      if (labels) {
        const sent = plan.links.slice(index * PER_CALL, (index + 1) * PER_CALL);
        state.links.push(...sent.map(({ system: s, code }, i) => ({ system: s, code, ...labels[i] })));
        return state;
      }
    }
    return { ...state, error: 'A reply was refused twice; those links have no label' };
  },
  result: (state, p) => ({ label: 'unverified', source: p.source, links: state?.links ?? [], error: state?.error ?? null }),
});

function triageRouter(db) {
  const router = express.Router();
  const route = '/api/jobs/:id/triage';
  const isReady = ({ enabled, apiKey, model }) => !!(enabled && apiKey && model);

  async function sourceFor(req, res) {
    const id = /^[1-9]\d{0,17}$/.test(req.params.id) ? req.params.id : null;
    const job = id ? await sourceResult(db, id, res.locals.user) : null;
    if (!job) res.status(404).json({ error: 'No such count' });
    return job;
  }

  // What would be sent and what it costs, and the last kept labels. Nothing is sent by asking this.
  router.get(route, async (req, res) => {
    const source = await sourceFor(req, res);
    if (!source) return;
    const { links, payloads, leftOut, unnamed } = await planOf(db, source.result);
    const { rows } = await db.query(
      `SELECT result FROM job WHERE owner = $1 AND kind = 'ai-triage' AND state = 'done' AND params->>'source' = $2
       ORDER BY id DESC LIMIT 1`, [res.locals.user, String(source.id)]);
    res.locals.auditDetail = { source: source.id };
    const settings = await readSettings(db);
    res.json({ ready: isReady(settings), model: settings.model, links: links.length, calls: payloads.length,
      characters: payloads.reduce((n, p) => n + SYSTEM_PROMPT.length + JSON.stringify(p).length, 0),
      leftOut, unnamed, last: rows[0]?.result ?? null });
  });

  router.post(route, async (req, res) => {
    const source = await sourceFor(req, res);
    if (!source) return;
    if (!isReady(await readSettings(db))) return void res.status(409).json({ error: 'AI is off or not set up' });
    const { payloads } = await planOf(db, source.result);
    if (!payloads.length) return void res.status(409).json({ error: 'No ranked link can be sent' });
    const job = await addJob(db, res.locals.user, 'ai-triage',
      { source: String(source.id), batch: source.params.batch, user: res.locals.user, calls: payloads.length });
    res.locals.auditDetail = { source: source.id, job, calls: payloads.length };
    res.status(202).json({ job });
  });

  return router;
}

module.exports = { triageRouter, aiTriageJob };
