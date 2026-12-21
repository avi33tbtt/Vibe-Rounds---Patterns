import express from 'express';
import { addBatch } from './batches.ts';
import { addJob } from './jobs.ts';
import type { Db } from './sessions.ts';

const MAX_ENTRIES = 5000;

// Mounted behind the sign-in gate. Progress and result come from the job routes, owner only.
export function batchRouter(db: Db) {
  const router = express.Router();

  router.post('/api/batches', express.json({ limit: '5mb' }), async (req, res) => {
    const { dataKind, bundle } = req.body ?? {};
    if (dataKind !== 'synthetic') {
      return void res.status(400).json({ error: 'Attest the data use: dataKind must be "synthetic"' });
    }
    const count = Array.isArray(bundle?.entry) ? bundle.entry.length : 0;
    if (count < 1 || count > MAX_ENTRIES) {
      return void res.status(400).json({ error: `bundle must have 1 to ${MAX_ENTRIES} entries` });
    }
    const batch = await addBatch(db, res.locals.user, dataKind, count, bundle);
    const job = await addJob(db, res.locals.user, 'import', { batch, count });
    res.locals.auditDetail = { batch, job, dataKind };
    res.status(202).json({ batch, job });
  });

  return router;
}
