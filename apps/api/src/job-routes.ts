import express, { type Request, type Response } from 'express';
import { addJob, cancelJob, getJob } from './jobs.ts';
import type { Db } from './sessions.ts';

// Mounted behind the sign-in gate. A job is visible to its owner only; anyone else gets "not found".
export function jobRouter(db: Db) {
  const router = express.Router();
  const idFrom = (req: Request) => {
    const id = String(req.params.id);
    return /^[1-9]\d{0,17}$/.test(id) ? id : null;
  };
  const notFound = (res: Response) => void res.status(404).json({ error: 'No such job' });

  router.post('/api/jobs/test', express.json({ limit: '1kb' }), async (req, res) => {
    const chunks = req.body?.chunks ?? 5;
    if (!Number.isInteger(chunks) || chunks < 1 || chunks > 1000) {
      return void res.status(400).json({ error: 'chunks must be a whole number from 1 to 1000' });
    }
    const id = await addJob(db, res.locals.user, 'test', { chunks });
    res.locals.auditDetail = { job: id };
    res.status(202).json({ id });
  });

  router.get('/api/jobs/:id', async (req, res) => {
    const id = idFrom(req);
    const job = id ? await getJob(db, id, res.locals.user) : null;
    if (!job) return notFound(res);
    res.locals.auditDetail = { job: job.id };
    const { kind, state, progress, total, result, error } = job;
    res.json({ id: job.id, kind, state, progress, total, result, error });
  });

  router.post('/api/jobs/:id/cancel', async (req, res) => {
    const id = idFrom(req);
    if (!id || !(await getJob(db, id, res.locals.user))) return notFound(res);
    res.locals.auditDetail = { job: id };
    if (!(await cancelJob(db, id, res.locals.user))) return void res.status(409).json({ error: 'The job is already over' });
    res.json({ ok: true });
  });

  return router;
}
