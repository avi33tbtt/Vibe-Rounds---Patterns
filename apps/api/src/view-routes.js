const express = require('express');
const { DEFAULT_DIAGNOSIS_CLASSES } = require('../../../packages/core/elements/classify.js');
const { getBatch } = require('./batches.js');
const { countBatch, listPatients, readElements, readUnidentified } = require('./elements.js');

const byClass = (elements) => [...new Set(elements.map((e) => e.class))].sort()
  .map((name) => ({ class: name, elements: elements.filter((e) => e.class === name) }));

// Read-only views of one batch. Only its owner sees it; anyone else gets "not found".
function viewRouter(db) {
  const router = express.Router();

  router.param('batch', async (req, res, next, id) => {
    const batch = /^[1-9]\d{0,17}$/.test(id) ? await getBatch(db, id) : null;
    if (!batch || batch.owner !== res.locals.user || batch.state !== 'complete') {
      return void res.status(404).json({ error: 'No such batch' });
    }
    res.locals.auditDetail = { batch: batch.id };
    next();
  });

  // Element dictionary. ?class=a,b filters the list; totals always cover the whole batch.
  router.get('/api/batches/:batch/elements', async (req, res) => {
    const classes = typeof req.query.class === 'string' ? req.query.class.split(',') : undefined;
    res.json({
      totals: await countBatch(db, req.params.batch),
      elements: await readElements(db, req.params.batch, { classes }),
    });
  });

  router.get('/api/batches/:batch/patients', async (req, res) => {
    const offset = /^\d{1,9}$/.test(req.query.offset) ? Number(req.query.offset) : 0;
    res.json(await listPatients(db, req.params.batch, { offset }));
  });

  router.get('/api/batches/:batch/patients/:patient', async (req, res) => {
    const { batch, patient } = req.params;
    res.locals.auditDetail = { batch, patient };
    const { records, dataPoints, elements } = await countBatch(db, batch, { patient });
    if (!records) return void res.status(404).json({ error: 'No such patient' });
    res.json({ patientId: patient, records, dataPoints, elements });
  });

  // Conditions default to the diagnosis classes (R1); ?class=all or ?class=a,b changes that.
  // Treatments are only elements of kind treatment: unmatched is never a treatment (ND-14).
  router.get('/api/batches/:batch/patients/:patient/conditions-treatments', async (req, res) => {
    const { batch, patient } = req.params;
    res.locals.auditDetail = { batch, patient };
    if (!(await countBatch(db, batch, { patient })).records) {
      return void res.status(404).json({ error: 'No such patient' });
    }
    const asked = typeof req.query.class === 'string' ? req.query.class : undefined;
    const classes = asked === 'all' ? undefined : asked?.split(',') ?? DEFAULT_DIAGNOSIS_CLASSES;
    const conditions = await readElements(db, batch, { patient, classes, resourceType: 'Condition' });
    const treatments = (await readElements(db, batch, { patient })).filter((e) => e.kind === 'treatment');
    res.json({
      conditions: byClass(conditions), treatments: byClass(treatments),
      unidentified: await readUnidentified(db, batch, { patient }),
    });
  });

  return router;
}

module.exports = { viewRouter };
