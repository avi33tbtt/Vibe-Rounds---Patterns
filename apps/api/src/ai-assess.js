const express = require('express');
const { buildPayload } = require('../../../packages/core/ai/payload.js');
const { checkReply } = require('../../../packages/core/ai/reply.js');
const { askModel } = require('./ai-provider.js');
const { readSettings } = require('./ai-settings.js');
const { writeAudit } = require('./audit.js');
const { addJob } = require('./jobs.js');
const { displayName } = require('./terminology.js');

const asId = (value) => (/^[1-9]\d{0,17}$/.test(value) ? value : null);

// Demo wording, not approved by the content owner (ND-6).
const SYSTEM_PROMPT = `You comment on a crude "A then B" timing pattern. You get codes, names and counts only.
Timing is not cause, and you never confirm a clinical claim.
Reply with one JSON object and nothing else:
{"verdict": "plausible" | "doubtful" | "cannot tell", "summary": "up to 600 characters", "caveats": ["up to 5 short strings"]}`;

// params: { pattern, run }. The result is seen by whoever asked, and no one else.
const aiAssessmentJob = (fetchImpl) => ({
  total: () => 1,
  chunk: async (_i, p, _soFar, db) => {
    const settings = await readSettings(db);
    if (!settings.enabled) return { ok: false, error: 'AI is off' };
    const { rows: [found] } = await db.query(
      `SELECT v.definition, e.result FROM evidence_run e
       JOIN pattern_version v ON v.pattern_id = e.pattern_id AND v.version = e.version
       WHERE e.id = $1 AND e.pattern_id = $2`, [p.run, p.pattern]);
    if (!found) throw new Error('No such run');
    const { a, b } = found.definition;
    const names = { a: await displayName(db, a.system, a.code), b: await displayName(db, b.system, b.code) };
    const payload = buildPayload({ definition: found.definition, result: found.result, names });
    const { provider, model } = settings;
    // The call is written down before it is made: no line, no call.
    const record = (outcome, status) => writeAudit(db, { user: p.user, method: 'CALL', route: 'ai-assessment',
      status, address: null, detail: { pattern: p.pattern, run: p.run, provider, model, outcome } });
    await record('sending', 102);
    let text;
    try {
      text = await askModel(settings, { system: SYSTEM_PROMPT, user: JSON.stringify(payload), maxTokens: 1500 }, fetchImpl);
    } catch (error) {
      await record('call failed', 502);
      return { ok: false, error: error.message };
    }
    const assessment = checkReply(text);
    await record(assessment ? 'reply accepted' : 'reply refused', assessment ? 200 : 502);
    return assessment
      ? { ok: true, label: 'unverified', provider, model, run: p.run, assessment }
      : { ok: false, error: 'The reply did not have the expected shape. Nothing was kept.' };
  },
  result: (soFar) => soFar,
});

// Asking changes no status: the review and the lifecycle label stay as they are (ND-3).
function assessRouter(db) {
  const router = express.Router();
  router.post('/api/patterns/:id/runs/:run/assessment', async (req, res) => {
    const id = asId(req.params.id);
    const run = asId(req.params.run);
    const mayReview = res.locals.roles.includes('admin') || res.locals.roles.includes('reviewer');
    const { rows } = id && run ? await db.query(
      `SELECT 1 FROM evidence_run e JOIN pattern p ON p.id = e.pattern_id
       WHERE e.id = $1 AND p.id = $2 AND (p.owner = $3 OR $4)`, [run, id, res.locals.user, mayReview]) : { rows: [] };
    if (!rows.length) return void res.status(404).json({ error: 'No such run' });
    const { enabled, apiKey, model } = await readSettings(db);
    if (!enabled || !apiKey || !model) return void res.status(409).json({ error: 'AI is off or not set up' });
    const job = await addJob(db, res.locals.user, 'ai-assessment', { pattern: id, run, user: res.locals.user });
    res.locals.auditDetail = { pattern: id, run, job };
    res.status(202).json({ job });
  });
  return router;
}

module.exports = { assessRouter, aiAssessmentJob };
