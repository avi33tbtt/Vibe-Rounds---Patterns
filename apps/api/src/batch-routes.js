const { createHash } = require('node:crypto');
const express = require('express');
const { normalise } = require('../../../packages/core/import/normalise.js');
const { addBatch, addPart, clearUnused, suffixFor, tablesExist } = require('./batches.js');
const { addJob } = require('./jobs.js');

const MAX_RESOURCES = 100000; // in one file

// Mounted behind the sign-in gate. An import is one or more requests (one per file) into one batch;
// the job starts with the request that does not say "more". Progress and result: job routes, owner only.
function batchRouter(db) {
  const router = express.Router();
  const body = express.json({ limit: '50mb' });

  const read = (req, res) => {
    const found = normalise(req.body?.bundle);
    if (found.resources.length && found.resources.length <= MAX_RESOURCES) return found;
    const error = found.resources.length ? `A file can hold up to ${MAX_RESOURCES} records`
      : 'No records this app can use were found';
    res.status(400).json({ error, skipped: found.skipped });
    return null;
  };

  const save = async (req, res, batch, found) => {
    if (found) {
      const stored = await addPart(db, batch, found.resources.map((r) => ({
        ...r, digest: createHash('sha256').update(JSON.stringify(r)).digest('hex'),
      })));
      if (!stored) return void res.status(409).json({ error: 'This file has a patient id already used by a different patient' });
    }
    res.locals.auditDetail = { batch };
    if (req.body.more === true) return void res.status(201).json({ batch, skipped: found?.skipped ?? {} });
    const { rows: [{ parts, count }] } = await db.query(
      `SELECT count(*)::int AS parts, (SELECT count(*)::int FROM upload_id WHERE batch_id = $1) AS count
       FROM upload_part WHERE batch_id = $1`, [batch]);
    if (!parts) return void res.status(400).json({ error: 'Nothing was uploaded' });
    const job = await addJob(db, res.locals.user, 'import', { batch, parts, count });
    res.locals.auditDetail = { batch, job };
    res.status(202).json({ batch, job, skipped: found?.skipped ?? {} });
  };

  router.post('/api/batches', body, async (req, res) => {
    const { dataKind, batchName } = req.body ?? {};
    if (dataKind !== 'synthetic') {
      return void res.status(400).json({ error: 'Attest the data use: dataKind must be "synthetic"' });
    }
    const suffix = suffixFor(batchName);
    if (!suffix) return void res.status(400).json({ error: 'batchName needs 1 to 30 letters or digits' });
    const found = read(req, res);
    if (!found) return;
    const taken = () => void res.status(409).json({ error: 'A batch with this name already exists' });
    if (await tablesExist(db, suffix)) return taken(); // never write over another app's batch
    await clearUnused(db, res.locals.user, suffix);
    let batch;
    try {
      batch = await addBatch(db, res.locals.user, dataKind, batchName, found.resources.length);
    } catch (error) {
      if (error.code === '23505') return taken();
      throw error;
    }
    await save(req, res, batch, found);
  });

  router.post('/api/batches/:id/parts', body, async (req, res) => {
    const id = /^[1-9]\d{0,17}$/.test(req.params.id) ? req.params.id : null;
    const { rows } = id ? await db.query(
      `SELECT 1 FROM batch b WHERE b.id = $1 AND b.owner = $2 AND b.state = 'pending'
         AND NOT EXISTS (SELECT 1 FROM job j WHERE j.kind = 'import' AND j.params->>'batch' = b.id::text)`,
      [id, res.locals.user]) : { rows: [] };
    if (!rows.length) return void res.status(404).json({ error: 'No open upload' });
    let found = null;
    if (req.body?.bundle !== undefined) {
      found = read(req, res);
      if (!found) return;
    }
    await save(req, res, id, found);
  });

  return router;
}

module.exports = { batchRouter };
