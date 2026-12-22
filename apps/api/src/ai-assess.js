const express = require('express');
const { buildPayload } = require('../../../packages/core/ai/payload.js');
const { warningsFor } = require('../../../packages/core/ai/warnings.js');
const { checkReply, whyRefused } = require('../../../packages/core/ai/reply.js');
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

const STRICTER = `${SYSTEM_PROMPT}
Your last reply was refused. Send only the JSON object: no other words, no code fence, no extra fields.`;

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
    let text;
    // A refused reply gets one more try with stricter instructions; a failed call does not (R9).
    for (const [attempt, system] of [SYSTEM_PROMPT, STRICTER].entries()) {
      await record(attempt ? 'sending again' : 'sending', 102);
      try {
        text = await askModel(settings, { system, user: JSON.stringify(payload), maxTokens: 1500 }, fetchImpl);
      } catch (error) {
        await record('call failed', 502);
        return { ok: false, error: `${error.message}. Nothing was kept.` };
      }
      const assessment = checkReply(text);
      await record(assessment ? 'reply accepted' : 'reply refused', assessment ? 200 : 502);
      if (assessment) return { ok: true, label: 'unverified', provider, model, run: p.run, assessment };
    }
    // The raw reply is in the job result, which only the person who asked can read.
    return { ok: false, error: `${whyRefused(text)}, twice. Nothing was kept as an assessment.`, raw: text.slice(0, 4000) };
  },
  result: (soFar) => soFar,
});

// Asking changes no status: the review and the lifecycle label stay as they are (ND-3).
function assessRouter(db) {
  const router = express.Router();
  const route = '/api/patterns/:id/runs/:run/assessment';

  // The run, if this person may ask about it: the pattern's owner, or a reviewer or admin.
  async function runFor(req, res) {
    const id = asId(req.params.id);
    const run = asId(req.params.run);
    const mayReview = res.locals.roles.includes('admin') || res.locals.roles.includes('reviewer');
    const { rows } = id && run ? await db.query(
      `SELECT v.definition FROM evidence_run e JOIN pattern p ON p.id = e.pattern_id
       JOIN pattern_version v ON v.pattern_id = e.pattern_id AND v.version = e.version
       WHERE e.id = $1 AND p.id = $2 AND (p.owner = $3 OR $4)`, [run, id, res.locals.user, mayReview]) : { rows: [] };
    if (!rows.length) return void res.status(404).json({ error: 'No such run' });
    return { id, run, definition: rows[0].definition };
  }
  const isReady = ({ enabled, apiKey, model }) => !!(enabled && apiKey && model);

  // What to know before sending. Nothing is sent by asking this.
  router.get(route, async (req, res) => {
    const found = await runFor(req, res);
    if (!found) return;
    const { a, b } = found.definition;
    const names = { a: await displayName(db, a.system, a.code), b: await displayName(db, b.system, b.code) };
    res.locals.auditDetail = { pattern: found.id, run: found.run };
    res.json({ ready: isReady(await readSettings(db)), warnings: warningsFor(names) });
  });

  router.post(route, async (req, res) => {
    const found = await runFor(req, res);
    if (!found) return;
    if (!isReady(await readSettings(db))) return void res.status(409).json({ error: 'AI is off or not set up' });
    if (found.definition.type === 'chain') {
      return void res.status(409).json({ error: 'AI assessment does not cover chains of 3 or more steps yet' });
    }
    if (found.definition.a.is || found.definition.b.is) {
      return void res.status(409).json({ error: 'AI assessment does not cover lab steps yet' });
    }
    const { id, run } = found;
    const job = await addJob(db, res.locals.user, 'ai-assessment', { pattern: id, run, user: res.locals.user });
    res.locals.auditDetail = { pattern: id, run, job };
    res.status(202).json({ job });
  });

  return router;
}

module.exports = { assessRouter, aiAssessmentJob };
