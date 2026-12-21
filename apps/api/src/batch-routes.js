const express = require('express');
const { addBatch, suffixFor, tablesExist } = require('./batches.js');
const { addJob } = require('./jobs.js');

const MAX_ENTRIES = 5000;

// Mounted behind the sign-in gate. Progress and result come from the job routes, owner only.
function batchRouter(db) {
  const router = express.Router();

  router.post('/api/batches', express.json({ limit: '5mb' }), async (req, res) => {
    const { dataKind, batchName, bundle } = req.body ?? {};
    if (dataKind !== 'synthetic') {
      return void res.status(400).json({ error: 'Attest the data use: dataKind must be "synthetic"' });
    }
    const count = Array.isArray(bundle?.entry) ? bundle.entry.length : 0;
    if (count < 1 || count > MAX_ENTRIES) {
      return void res.status(400).json({ error: `bundle must have 1 to ${MAX_ENTRIES} entries` });
    }
    const suffix = suffixFor(batchName);
    if (!suffix) return void res.status(400).json({ error: 'batchName needs 1 to 30 letters or digits' });
    const taken = () => void res.status(409).json({ error: 'A batch with this name already exists' });
    if (await tablesExist(db, suffix)) return taken(); // never write over another app's batch
    let batch;
    try {
      batch = await addBatch(db, res.locals.user, dataKind, batchName, count, bundle);
    } catch (error) {
      if (error.code === '23505') return taken();
      throw error;
    }
    const job = await addJob(db, res.locals.user, 'import', { batch, count });
    res.locals.auditDetail = { batch, job, dataKind };
    res.status(202).json({ batch, job });
  });

  return router;
}

module.exports = { batchRouter };
