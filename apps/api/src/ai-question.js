// A model suggests one question from the batch's codes, names and masked counts (ND-21, ND-37).
// The suggestion only fills the form: nothing is saved or run here. It stays in the job, read by its owner only.
const express = require('express');
const { questionPayload, checkQuestion } = require('../../../packages/core/ai/question.js');
const { askModel } = require('./ai-provider.js');
const { readSettings } = require('./ai-settings.js');
const { writeAudit } = require('./audit.js');
const { getBatch } = require('./batches.js');
const { readElements } = require('./elements.js');
const { addJob } = require('./jobs.js');
const { displayName } = require('./terminology.js');

// Demo wording, not approved by the content owner (ND-6).
const SYSTEM_PROMPT = `You suggest one clinically meaningful question about what was recorded after what. You get question kinds, codes, names and counts only.
Choose one kind and, for each entry of its "picks", one element id, never the same id twice. A "test" pick needs an element with "test": true and a result; an "any" pick has result null.
Prefer elements recorded in enough patients to give an answer. Timing is not cause, and you never claim a finding.
Reply with one JSON object and nothing else:
{"kind": "kind id", "picks": [element ids in order], "results": [result or null, one per pick], "days": whole number, "reason": "up to 200 characters"}`;
const STRICTER = `${SYSTEM_PROMPT}\nYour last reply was refused. Send only the JSON object: no other words, no extra fields.`;

// What would be sent, or null when the batch has too little to ask about.
async function planOf(db, batch) {
  const elements = await readElements(db, batch);
  let sent;
  try {
    ({ sent } = questionPayload({ elements, names: new Map() }));
  } catch {
    return null;
  }
  const names = new Map();
  for (const { system, code } of sent) {
    const name = await displayName(db, system, code);
    if (name) names.set(`${system}|${code}`, name);
  }
  return questionPayload({ elements, names });
}

// params: { batch, user }. One chunk is one call, plus one retry when the reply is refused.
const aiQuestionJob = (fetchImpl) => ({
  total: () => 1,
  chunk: async (_i, p, _soFar, db) => {
    const settings = await readSettings(db);
    if (!settings.enabled) return { ok: false, error: 'AI is off' };
    const plan = await planOf(db, p.batch);
    if (!plan) return { ok: false, error: 'Too few coded elements to ask about' };
    const { provider, model } = settings;
    // The call is written down before it is made: no line, no call.
    const record = (outcome, status) => writeAudit(db, { user: p.user, method: 'CALL', route: 'ai-question',
      status, address: null, detail: { batch: p.batch, provider, model, outcome } });
    for (const [attempt, system] of [SYSTEM_PROMPT, STRICTER].entries()) {
      await record(attempt ? 'sending again' : 'sending', 102);
      let text;
      try {
        text = await askModel(settings, { system, user: JSON.stringify(plan.payload), maxTokens: 1500 }, fetchImpl);
      } catch (error) {
        await record('call failed', 502);
        return { ok: false, error: error.message };
      }
      const question = checkQuestion(text, plan.sent);
      await record(question ? 'reply accepted' : 'reply refused', question ? 200 : 502);
      if (question) return { ok: true, label: 'unverified', provider, model, question };
    }
    return { ok: false, error: 'A reply was refused twice; no question was suggested' };
  },
  result: (soFar) => soFar,
});

function questionRouter(db) {
  const router = express.Router();
  const route = '/api/batches/:batch/question-suggestion';
  const isReady = ({ enabled, apiKey, model }) => !!(enabled && apiKey && model);

  // Only the batch's owner; anyone else gets "not found".
  router.param('batch', async (req, res, next, id) => {
    const batch = /^[1-9]\d{0,17}$/.test(id) ? await getBatch(db, id) : null;
    if (!batch || batch.owner !== res.locals.user || batch.state !== 'complete') {
      return void res.status(404).json({ error: 'No such batch' });
    }
    res.locals.auditDetail = { batch: batch.id };
    next();
  });

  // What would be sent, said before sending (R10). Nothing is sent by asking this.
  router.get(route, async (req, res) => {
    const settings = await readSettings(db);
    const plan = await planOf(db, req.params.batch);
    res.json({ ready: isReady(settings), model: settings.model, elements: plan?.sent.length ?? 0,
      characters: plan ? SYSTEM_PROMPT.length + JSON.stringify(plan.payload).length : 0 });
  });

  router.post(route, async (req, res) => {
    if (!isReady(await readSettings(db))) return void res.status(409).json({ error: 'AI is off or not set up' });
    const { batch } = req.params;
    const job = await addJob(db, res.locals.user, 'ai-question', { batch, user: res.locals.user });
    res.locals.auditDetail = { batch, job };
    res.status(202).json({ job });
  });

  return router;
}

module.exports = { questionRouter, aiQuestionJob };
