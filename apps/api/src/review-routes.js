const express = require('express');
const { readNames } = require('./elements.js');
const { lifecycleLabel } = require('../../../packages/core/patterns/label.js');

const DECISIONS = ['verified', 'rejected', 'needs investigation'];
const asId = (value) => (/^[1-9]\d{0,17}$/.test(value) ? value : null);
const mayReview = (roles) => roles.includes('admin') || roles.includes('reviewer');

// Reviews are added, never changed (ND-4). Reviewers and admins see any pattern's runs (already masked)
// and reviews; anyone else sees only their own patterns and cannot review.
function reviewRouter(db) {
  const router = express.Router();

  async function patternOf(req, res) {
    const id = asId(req.params.id);
    const { rows } = id ? await db.query('SELECT id, owner FROM pattern WHERE id = $1 AND deleted_at IS NULL', [id]) : { rows: [] };
    const seen = rows[0] && (rows[0].owner === res.locals.user || mayReview(res.locals.roles));
    if (!seen) res.status(404).json({ error: 'No such pattern' });
    return seen ? rows[0] : null;
  }

  // Everything the label needs, for every version of one pattern, newest first.
  async function history(pattern) {
    const [versions, runs, reviews] = await Promise.all([
      db.query('SELECT version FROM pattern_version WHERE pattern_id = $1 ORDER BY version', [pattern]),
      db.query(`SELECT r.id, r.version, r.batch_id AS batch, r.created_at AS "createdAt", r.result,
        r.batch_id IS NOT DISTINCT FROM p.found_in_batch AS discovery
        FROM evidence_run r JOIN pattern p ON p.id = r.pattern_id WHERE r.pattern_id = $1 ORDER BY r.id DESC`, [pattern]),
      db.query(`SELECT id, version, run_id AS "runId", reviewer, statistical, ai_assessment AS ai, human, note,
        created_at AS "createdAt" FROM review WHERE pattern_id = $1 ORDER BY id DESC`, [pattern]),
    ]);
    const labels = versions.rows.map(({ version }) => ({
      version,
      label: lifecycleLabel({
        review: reviews.rows.find((r) => r.version === version),
        latestRunId: runs.rows.find((r) => r.version === version)?.id,
      }),
    }));
    return { labels, runs: runs.rows, reviews: reviews.rows };
  }

  // Names for the codes shown in patterns and results.
  router.get('/api/names', async (_req, res) => {
    res.json({ names: await readNames(db, res.locals.user, mayReview(res.locals.roles)) });
  });

  // Every pattern this person may see, with its versions. Labels and runs come from the history route below.
  router.get('/api/registry', async (_req, res) => {
    const canReview = mayReview(res.locals.roles);
    const { rows } = await db.query(
      `SELECT p.id, p.name, p.owner, v.version, v.definition, v.hash FROM pattern p
       JOIN pattern_version v ON v.pattern_id = p.id WHERE ($2 OR p.owner = $1) AND p.deleted_at IS NULL ORDER BY p.id, v.version`,
      [res.locals.user, canReview]);
    const patterns = [...Map.groupBy(rows, (r) => r.id).values()].map((list) => ({
      id: list[0].id, name: list[0].name, owner: list[0].owner, mine: list[0].owner === res.locals.user,
      versions: list.map(({ version, definition, hash }) => ({ version, definition, hash })),
    }));
    res.locals.auditDetail = { patterns: patterns.length };
    res.json({ canReview, patterns });
  });

  router.get('/api/patterns/:id/reviews', async (req, res) => {
    const pattern = await patternOf(req, res);
    if (!pattern) return;
    res.locals.auditDetail = { pattern: pattern.id };
    res.json(await history(pattern.id));
  });

  router.post('/api/patterns/:id/versions/:version/reviews', express.json({ limit: '4kb' }), async (req, res) => {
    const pattern = await patternOf(req, res);
    if (!pattern) return;
    const refuse = (status, error) => void res.status(status).json({ error });
    if (!mayReview(res.locals.roles)) return refuse(403, 'Only a reviewer or admin can review');
    const { run, decision, note = '' } = req.body ?? {};
    if (!DECISIONS.includes(decision)) return refuse(400, `decision must be one of: ${DECISIONS.join(', ')}`);
    if (typeof note !== 'string' || note.length > 500) return refuse(400, 'note can be up to 500 characters');
    // Approving needs two different people the app can tell apart (ND-24, ND-31).
    if (decision === 'verified') {
      if (pattern.owner === res.locals.user) return refuse(403, 'You cannot approve a pattern you created');
      const { rows } = await db.query("SELECT 1 FROM app_user WHERE issuer = 'local' AND subject = $1", [pattern.owner]);
      if (res.locals.shared || !rows.length) {
        return refuse(403, 'Approval needs a named reviewer and a pattern made by a named account');
      }
    }
    const version = /^[1-9]\d{0,8}$/.test(req.params.version) ? req.params.version : null;
    const runId = asId(String(run ?? ''));
    // Found by exploring this batch, so a run on it tests nothing (ND-35).
    if (decision === 'verified' && runId) {
      const { rows } = await db.query(
        `SELECT 1 FROM evidence_run r JOIN pattern p ON p.id = r.pattern_id
         WHERE r.id = $1 AND p.id = $2 AND r.batch_id = p.found_in_batch`, [runId, pattern.id]);
      if (rows.length) return refuse(403, 'The pattern was found in this batch. Run it on another batch first');
    }
    const { rows: [added] } = version && runId ? await db.query(
      `INSERT INTO review (pattern_id, version, run_id, reviewer, statistical, human, note)
       SELECT pattern_id, version, id, $4,
         CASE WHEN result->>'share' IS NULL THEN 'not shown' ELSE 'computed' END, $5, nullif($6, '')
       FROM evidence_run WHERE id = $1 AND pattern_id = $2 AND version = $3 RETURNING id`,
      [runId, pattern.id, version, res.locals.user, decision, note.trim()]) : { rows: [] };
    if (!added) return refuse(404, 'No such run');
    res.locals.auditDetail = { pattern: pattern.id, version: Number(version), run: runId, review: added.id };
    const { labels } = await history(pattern.id);
    res.status(201).json({ id: added.id, label: labels.find((l) => l.version === Number(version)).label });
  });

  return router;
}

module.exports = { reviewRouter };
