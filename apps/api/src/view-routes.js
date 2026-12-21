const express = require('express');
const { getBatch } = require('./batches.js');
const { countBatch, readElements } = require('./elements.js');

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

  return router;
}

module.exports = { viewRouter };
