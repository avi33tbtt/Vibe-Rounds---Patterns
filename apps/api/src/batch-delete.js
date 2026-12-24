// Deleting a batch (ND-23): admin only, a plan first, then the batch name typed back. Imported data and job
// summaries go; masked evidence runs stay; the batch row stays as the tombstone.
const express = require('express');
const { batchTableNames } = require('./shared-tables.js');

async function planFor(db, id) {
  const { rows: [counts] } = await db.query(
    `SELECT count(DISTINCT patient_id)::int AS patients, count(*)::int AS records,
       (SELECT count(*)::int FROM evidence_run WHERE batch_id = $1::bigint) AS "evidenceKept"
     FROM element_record WHERE batch_id = $1::bigint`, [id]);
  return counts;
}

function deleteRouter(db) {
  const router = express.Router();

  // Only the owner's complete batch, and only for an admin.
  const load = async (req, res) => {
    const { id } = req.params;
    if (!res.locals.roles.includes('admin')) return void res.status(403).json({ error: 'Only an admin can delete data' });
    const { rows: [batch] } = /^[1-9]\d{0,17}$/.test(id) ? await db.query(
      `SELECT id, name, suffix FROM batch WHERE id = $1 AND owner = $2 AND state = 'complete'`,
      [id, res.locals.user]) : { rows: [] };
    if (!batch) return void res.status(404).json({ error: 'No such batch' });
    res.locals.auditDetail = { batch: batch.id };
    return batch;
  };

  router.get('/api/batches/:id/delete-plan', async (req, res) => {
    const batch = await load(req, res);
    if (batch) res.json({ name: batch.name, ...await planFor(db, batch.id) });
  });

  router.post('/api/batches/:id/delete', express.json({ limit: '1kb' }), async (req, res) => {
    const batch = await load(req, res);
    if (!batch) return;
    if (req.body?.confirm !== batch.name) return void res.status(400).json({ error: 'Type the batch name exactly' });
    const { rows: busy } = await db.query(
      `SELECT 1 FROM job WHERE params->>'batch' = $1 AND state IN ('queued', 'running') LIMIT 1`, [String(batch.id)]);
    if (busy.length) return void res.status(409).json({ error: 'A job is still running on this batch' });
    const counts = await planFor(db, batch.id);
    // The batch is marked last, so a delete that stops part way can be run again.
    await db.query(`DROP TABLE IF EXISTS ${batchTableNames(batch.suffix).join(', ')}`);
    await db.query('DELETE FROM element_record WHERE batch_id = $1', [batch.id]);
    await db.query('DELETE FROM record_link WHERE batch_id = $1', [batch.id]);
    await db.query('DELETE FROM encounter_record WHERE batch_id = $1', [batch.id]);
    await db.query('DELETE FROM patient_journey WHERE batch_id = $1', [batch.id]);
    await db.query('DELETE FROM method_run WHERE batch_id = $1', [batch.id]);
    await db.query('DELETE FROM method_run WHERE batch_id = $1', [batch.id]);
    await db.query(`DELETE FROM job WHERE params->>'batch' = $1`, [String(batch.id)]);
    await db.query(
      `UPDATE batch SET state = 'deleted', suffix = 'deleted_' || id, upload = NULL,
         deleted_by = $2, deleted_at = now(), deleted_counts = $3 WHERE id = $1`,
      [batch.id, res.locals.user, JSON.stringify(counts)]);
    res.json({ ok: true });
  });

  return router;
}

module.exports = { deleteRouter };
