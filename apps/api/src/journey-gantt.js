// The Journey tab's Gantt data for one patient (plan section 23). Owner only, never exported.
const express = require('express');
const { ganttOf } = require('../../../packages/core/journey/gantt.js');
const { getBatch } = require('./batches.js');
const { countBatch, readElements, readPoints } = require('./elements.js');

// The batch and patient, only for the batch owner; otherwise answers "not found" and returns null.
async function ownedPatient(db, req, res) {
  const { batch: id, patient } = req.params;
  const batch = /^[1-9]\d{0,17}$/.test(id) ? await getBatch(db, id) : null;
  if (!batch || batch.owner !== res.locals.user || batch.state !== 'complete') {
    res.status(404).json({ error: 'No such batch' });
    return null;
  }
  res.locals.auditDetail = { batch: batch.id, patient };
  if (!(await countBatch(db, batch.id, { patient })).records) {
    res.status(404).json({ error: 'No such patient' });
    return null;
  }
  return { batch, patient };
}

function ganttRouter(db) {
  const router = express.Router();
  router.get('/api/batches/:batch/patients/:patient/gantt', async (req, res) => {
    const found = await ownedPatient(db, req, res);
    if (!found) return;
    const { batch, patient } = found;
    const { rows: encounters } = await db.query(
      'SELECT class, time_start, time_end FROM encounter_record WHERE batch_id = $1 AND patient_id = $2',
      [batch.id, patient]);
    res.json(ganttOf({
      elements: await readElements(db, batch.id, { patient }),
      points: await readPoints(db, batch.id, patient), encounters,
    }));
  });
  return router;
}

module.exports = { ganttRouter, ownedPatient };
