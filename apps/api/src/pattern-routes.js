const express = require('express');
const { definePattern, stepsOf, MOST_STEPS } = require('../../../packages/core/patterns/definition.js');
const { getBatch } = require('./batches.js');
const { countBatch } = require('./elements.js');
const { addJob } = require('./jobs.js');
const { elementsOf } = require('../../../packages/core/patterns/definition.js');
const { GROUPS } = require('./pattern-groups.js');

const asId = (value) => (/^[1-9]\d{0,17}$/.test(value) ? value : null);
const asVersion = (value) => (/^[1-9]\d{0,8}$/.test(value) ? value : null);

// Patterns belong to the person who made them; anyone else gets "not found".
function patternRouter(db) {
  const router = express.Router();
  const body = express.json({ limit: '32kb' });
  const read = (req, res) => {
    try {
      return definePattern(req.body?.definition);
    } catch (error) {
      res.status(400).json({ error: error.message });
      return null;
    }
  };

  router.get('/api/patterns', async (_req, res) => {
    const { rows } = await db.query(
      `SELECT p.id, p.name, v.version, v.definition, v.hash FROM pattern p
       JOIN pattern_version v ON v.pattern_id = p.id WHERE p.owner = $1 AND p.deleted_at IS NULL ORDER BY p.id, v.version`,
      [res.locals.user]);
    res.json({ patterns: rows });
  });

  router.post('/api/patterns', body, async (req, res) => {
    const name = typeof req.body?.name === 'string' ? req.body.name.trim() : '';
    if (!name || name.length > 120) return void res.status(400).json({ error: 'name needs 1 to 120 characters' });
    const made = read(req, res);
    if (!made) return;
    let foundIn = null;
    if (req.body.foundIn !== undefined) {
      const id = asId(String(req.body.foundIn));
      const batch = id ? await getBatch(db, id) : null;
      if (!batch || batch.owner !== res.locals.user || batch.state !== 'complete') {
        return void res.status(404).json({ error: 'No such batch' });
      }
      foundIn = batch.id;
    }
    // One statement, so a pattern never exists without its first version.
    const { rows } = await db.query(
      `WITH p AS (INSERT INTO pattern (owner, name, found_in_batch) VALUES ($1, $2, $5) RETURNING id)
       INSERT INTO pattern_version (pattern_id, version, definition, hash)
       SELECT id, 1, $3, $4 FROM p RETURNING pattern_id AS id, version, hash`,
      [res.locals.user, name, JSON.stringify(made.definition), made.hash, foundIn]);
    res.locals.auditDetail = { pattern: rows[0].id, version: 1, ...(foundIn && { foundIn }) };
    res.status(201).json(rows[0]);
  });

  // Renames a pattern. A changed definition is a new version (the route below).
  router.post('/api/patterns/:id/name', body, async (req, res) => {
    const name = typeof req.body?.name === 'string' ? req.body.name.trim() : '';
    if (!name || name.length > 120) return void res.status(400).json({ error: 'name needs 1 to 120 characters' });
    const id = asId(req.params.id);
    const { rowCount } = id ? await db.query(
      'UPDATE pattern SET name = $1 WHERE id = $2 AND owner = $3 AND deleted_at IS NULL',
      [name, id, res.locals.user]) : { rowCount: 0 };
    if (!rowCount) return void res.status(404).json({ error: 'No such pattern' });
    res.locals.auditDetail = { pattern: id };
    res.json({ id });
  });

  router.post('/api/patterns/:id/delete', async (req, res) => {
    const id = asId(req.params.id);
    const { rowCount } = id ? await db.query(
      'UPDATE pattern SET deleted_at = now() WHERE id = $1 AND owner = $2 AND deleted_at IS NULL',
      [id, res.locals.user]) : { rowCount: 0 };
    if (!rowCount) return void res.status(404).json({ error: 'No such pattern' });
    res.locals.auditDetail = { pattern: id };
    res.json({ id });
  });

  // A new pattern with the latest version's definition (row P14.8). Runs and reviews are not copied. Where the
  // original was found by exploring, the copy was too, so a run on that batch stays discovery (ND-35).
  router.post('/api/patterns/:id/duplicate', async (req, res) => {
    const id = asId(req.params.id);
    const { rows } = id ? await db.query(
      `WITH source AS (
         SELECT p.name, p.found_in_batch, v.definition, v.hash FROM pattern p JOIN pattern_version v ON v.pattern_id = p.id
         WHERE p.id = $1 AND p.owner = $2 AND p.deleted_at IS NULL ORDER BY v.version DESC LIMIT 1),
       copy AS (INSERT INTO pattern (owner, name, found_in_batch)
         SELECT $2, left(name, 113) || ' (copy)', found_in_batch FROM source RETURNING id)
       INSERT INTO pattern_version (pattern_id, version, definition, hash)
       SELECT copy.id, 1, source.definition, source.hash FROM copy, source RETURNING pattern_id AS id, version, hash`,
      [id, res.locals.user]) : { rows: [] };
    if (!rows.length) return void res.status(404).json({ error: 'No such pattern' });
    res.locals.auditDetail = { pattern: rows[0].id, copyOf: id };
    res.status(201).json(rows[0]);
  });

  // Deleted patterns of this owner, and bringing one back with its versions, runs and reviews (row P14.9).
  router.get('/api/patterns-deleted', async (_req, res) => {
    const { rows } = await db.query(
      `SELECT p.id, p.name, p.deleted_at AS "deletedAt", count(v.version)::int AS versions
       FROM pattern p JOIN pattern_version v ON v.pattern_id = p.id
       WHERE p.owner = $1 AND p.deleted_at IS NOT NULL GROUP BY p.id ORDER BY p.deleted_at DESC, p.id DESC`,
      [res.locals.user]);
    res.json({ patterns: rows });
  });

  router.post('/api/patterns/:id/restore', async (req, res) => {
    const id = asId(req.params.id);
    const { rowCount } = id ? await db.query(
      'UPDATE pattern SET deleted_at = NULL WHERE id = $1 AND owner = $2 AND deleted_at IS NOT NULL',
      [id, res.locals.user]) : { rowCount: 0 };
    if (!rowCount) return void res.status(404).json({ error: 'No such deleted pattern' });
    res.locals.auditDetail = { pattern: id };
    res.json({ id });
  });

  router.post('/api/patterns/:id/versions', body, async (req, res) => {
    const id = /^[1-9]\d{0,17}$/.test(req.params.id) ? req.params.id : null;
    const { rows: found } = id
      ? await db.query('SELECT 1 FROM pattern WHERE id = $1 AND owner = $2 AND deleted_at IS NULL', [id, res.locals.user]) : { rows: [] };
    if (!found.length) return void res.status(404).json({ error: 'No such pattern' });
    const made = read(req, res);
    if (!made) return;
    try {
      const { rows } = await db.query(
        `INSERT INTO pattern_version (pattern_id, version, definition, hash)
         SELECT $1, max(version) + 1, $2, $3 FROM pattern_version WHERE pattern_id = $1
         RETURNING pattern_id AS id, version, hash`,
        [id, JSON.stringify(made.definition), made.hash]);
      res.locals.auditDetail = { pattern: id, version: rows[0].version };
      res.status(201).json(rows[0]);
    } catch (error) {
      if (error.code !== '23505') throw error;
      res.status(409).json({ error: 'This definition is already a version, or another save got there first' });
    }
  });

  // Starts an evidence run of one pattern version on one batch. Progress and cancel are on the job routes.
  router.post('/api/patterns/:id/versions/:version/runs', body, async (req, res) => {
    const id = asId(req.params.id);
    const version = asVersion(req.params.version);
    const { rows: found } = id && version ? await db.query(
      `SELECT 1 FROM pattern p JOIN pattern_version v ON v.pattern_id = p.id
       WHERE p.id = $1 AND v.version = $2 AND p.owner = $3 AND p.deleted_at IS NULL`, [id, version, res.locals.user]) : { rows: [] };
    if (!found.length) return void res.status(404).json({ error: 'No such pattern version' });
    const batchId = asId(String(req.body?.batch ?? ''));
    const batch = batchId ? await getBatch(db, batchId) : null;
    if (!batch || batch.owner !== res.locals.user || batch.state !== 'complete') {
      return void res.status(404).json({ error: 'No such batch' });
    }
    const { patients } = await countBatch(db, batch.id);
    const job = await addJob(db, res.locals.user, 'pattern-evidence',
      { pattern: id, version: Number(version), batch: batch.id, patients });
    res.locals.auditDetail = { pattern: id, version: Number(version), batch: batch.id, job };
    res.status(202).json({ job });
  });

  // What comes next after a chain still being built (row P12.13a). Saves no pattern; the job is the owner's alone.
  router.post('/api/pattern-next', body, async (req, res) => {
    const made = read(req, res);
    if (!made) return;
    if (stepsOf(made.definition).length >= MOST_STEPS) {
      return void res.status(400).json({ error: `A pattern cannot have more than ${MOST_STEPS} steps` });
    }
    const batchId = asId(String(req.body?.batch ?? ''));
    const batch = batchId ? await getBatch(db, batchId) : null;
    if (!batch || batch.owner !== res.locals.user || batch.state !== 'complete') {
      return void res.status(404).json({ error: 'No such batch' });
    }
    const { patients } = await countBatch(db, batch.id);
    const job = await addJob(db, res.locals.user, 'pattern-next', { definition: made.definition, batch: batch.id, patients });
    res.locals.auditDetail = { batch: batch.id, job };
    res.status(202).json({ job });
  });

  // The paths after one step (row P14.5). The job is the owner's alone and saves no pattern.
  router.post('/api/pattern-branches', body, async (req, res) => {
    const made = read(req, res);
    if (!made) return;
    const step = req.body?.step;
    if (!Number.isInteger(step) || step < 1 || step > stepsOf(made.definition).length) {
      return void res.status(400).json({ error: 'Choose a recorded step of the pattern' });
    }
    const batchId = asId(String(req.body?.batch ?? ''));
    const batch = batchId ? await getBatch(db, batchId) : null;
    if (!batch || batch.owner !== res.locals.user || batch.state !== 'complete') {
      return void res.status(404).json({ error: 'No such batch' });
    }
    const { patients } = await countBatch(db, batch.id);
    const job = await addJob(db, res.locals.user, 'pattern-branches',
      { definition: made.definition, step, batch: batch.id, patients });
    res.locals.auditDetail = { batch: batch.id, job };
    res.status(202).json({ job });
  });

  // The most frequent chains in one batch (row P14.6). The job is the owner's alone and saves no pattern.
  router.post('/api/pattern-discover', body, async (req, res) => {
    const windowDays = req.body?.windowDays ?? 90;
    if (!Number.isInteger(windowDays) || windowDays < 1 || windowDays > 36500) {
      return void res.status(400).json({ error: 'Days must be a whole number from 1 to 36500' });
    }
    const batchId = asId(String(req.body?.batch ?? ''));
    const batch = batchId ? await getBatch(db, batchId) : null;
    if (!batch || batch.owner !== res.locals.user || batch.state !== 'complete') {
      return void res.status(404).json({ error: 'No such batch' });
    }
    const { patients } = await countBatch(db, batch.id);
    const job = await addJob(db, res.locals.user, 'pattern-discover', { windowDays, batch: batch.id, patients });
    res.locals.auditDetail = { batch: batch.id, job };
    res.status(202).json({ job });
  });

  // The same chain split in groups (row P12.14a): with and without an element, by age band or by sex.
  router.post('/api/pattern-groups', body, async (req, res) => {
    const made = read(req, res);
    if (!made) return;
    const by = String(req.body?.by ?? '');
    if (!Object.hasOwn(GROUPS, by)) return void res.status(400).json({ error: 'Compare by element, age or sex' });
    let element;
    if (by === 'element') {
      const { system, code } = req.body.element ?? {};
      if (typeof system !== 'string' || typeof code !== 'string' || !system || !code) {
        return void res.status(400).json({ error: 'Choose an element with a system and a code' });
      }
      const inChain = [...stepsOf(made.definition), ...(made.definition.absent ?? [])].flatMap(elementsOf)
        .some((e) => e.system === system && e.code === code);
      if (inChain) return void res.status(400).json({ error: 'Choose an element that is not in the pattern' });
      element = { system, code };
    }
    const batchId = asId(String(req.body?.batch ?? ''));
    const batch = batchId ? await getBatch(db, batchId) : null;
    if (!batch || batch.owner !== res.locals.user || batch.state !== 'complete') {
      return void res.status(404).json({ error: 'No such batch' });
    }
    const { patients } = await countBatch(db, batch.id);
    const job = await addJob(db, res.locals.user, 'pattern-groups',
      { definition: made.definition, batch: batch.id, patients, by, element });
    res.locals.auditDetail = { batch: batch.id, job };
    res.status(202).json({ job });
  });

  // Stored runs are never replaced: every run of a pattern is listed, newest first (ND-18).
  const RUN = `SELECT id, version, batch_id AS batch, created_at AS "createdAt", result,
      (SELECT name FROM batch b WHERE b.id = evidence_run.batch_id) AS "batchName",
      batch_id IS NOT DISTINCT FROM (SELECT found_in_batch FROM pattern p WHERE p.id = evidence_run.pattern_id) AS discovery
    FROM evidence_run WHERE pattern_id = $1 AND owner = $2`;

  router.get('/api/patterns/:id/runs', async (req, res) => {
    const id = asId(req.params.id);
    const { rows } = id ? await db.query(`${RUN} ORDER BY id DESC LIMIT 100`, [id, res.locals.user]) : { rows: [] };
    res.locals.auditDetail = { pattern: id };
    res.json({ runs: rows });
  });

  router.get('/api/patterns/:id/runs/:run', async (req, res) => {
    const id = asId(req.params.id);
    const run = asId(req.params.run);
    const { rows } = id && run ? await db.query(`${RUN} AND id = $3`, [id, res.locals.user, run]) : { rows: [] };
    if (!rows.length) return void res.status(404).json({ error: 'No such run' });
    res.locals.auditDetail = { pattern: id, run };
    res.json(rows[0]);
  });

  // Lists the patients of one stored run by the step they reached (row P12.14c). The owner's run and batch only.
  router.post('/api/patterns/:id/runs/:run/patients', async (req, res) => {
    const id = asId(req.params.id);
    const run = asId(req.params.run);
    const { rows: [found] } = id && run ? await db.query(`${RUN} AND id = $3`, [id, res.locals.user, run]) : { rows: [] };
    const batch = found ? await getBatch(db, found.batch) : null;
    if (!batch || batch.owner !== res.locals.user || batch.state !== 'complete') {
      return void res.status(404).json({ error: 'No such run' });
    }
    const { patients } = await countBatch(db, batch.id);
    const job = await addJob(db, res.locals.user, 'pattern-patients',
      { definition: found.result.definition, batch: batch.id, patients });
    res.locals.auditDetail = { pattern: id, run, batch: batch.id, job };
    res.status(202).json({ job });
  });

  // Counts one stored run again with small counts shown (row P21.15a, ND-57). The owner's run and batch only,
  // audited. The result is read once from the batch's shown route; the stored run does not change.
  router.post('/api/patterns/:id/runs/:run/shown', async (req, res) => {
    const id = asId(req.params.id);
    const run = asId(req.params.run);
    const { rows: [found] } = id && run ? await db.query(`${RUN} AND id = $3`, [id, res.locals.user, run]) : { rows: [] };
    const batch = found ? await getBatch(db, found.batch) : null;
    if (!batch || batch.owner !== res.locals.user || batch.state !== 'complete') {
      return void res.status(404).json({ error: 'No such run' });
    }
    const { patients } = await countBatch(db, batch.id);
    const { id: pattern, version } = found.result.pattern;
    const job = await addJob(db, res.locals.user, 'pattern-shown', { pattern, version, batch: batch.id, patients, reveal: true });
    res.locals.auditDetail = { pattern: id, run, batch: batch.id, job, reveal: true };
    res.status(202).json({ job });
  });

  return router;
}

module.exports = { patternRouter };
