import express, { type Request, type Response, type NextFunction } from 'express';
import { audit } from './audit.ts';
import { authRouter, type AuthOptions } from './auth.ts';
import { batchRouter } from './batch-routes.ts';
import { jobRouter } from './job-routes.ts';

const noDb: AuthOptions = { db: { query: async () => { throw new Error('No database'); } } };

export function createApp(auth: AuthOptions = noDb) {
  const app = express();
  app.disable('x-powered-by');
  app.get('/api/health', (_req, res) => {
    res.json({ ok: true });
  });
  app.use(audit(auth.db)); // every request below is recorded; health holds no data
  app.use(authRouter(auth)); // routes below this line need a session
  app.use(jobRouter(auth.db));
  app.use(batchRouter(auth.db));
  app.use((_req, res) => {
    res.status(404).json({ error: 'Not found' });
  });
  app.use((error: Error & { status?: number }, _req: Request, res: Response, _next: NextFunction) => {
    const status = error.status && error.status < 500 ? error.status : 500;
    if (status === 500) console.error(error.message);
    res.status(status).json({ error: status === 500 ? 'Something went wrong' : 'Bad request' });
  });
  return app;
}
