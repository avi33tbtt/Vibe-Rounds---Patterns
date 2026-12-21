import express, { type Request, type Response, type NextFunction } from 'express';
import { authRouter, type AuthOptions } from './auth.ts';

const noDb: AuthOptions = { db: { query: async () => { throw new Error('No database'); } } };

export function createApp(auth: AuthOptions = noDb) {
  const app = express();
  app.disable('x-powered-by');
  app.get('/api/health', (_req, res) => {
    res.json({ ok: true });
  });
  app.use(authRouter(auth)); // routes below this line need a session
  app.use((error: Error & { status?: number }, _req: Request, res: Response, _next: NextFunction) => {
    const status = error.status && error.status < 500 ? error.status : 500;
    if (status === 500) console.error(error.message);
    res.status(status).json({ error: status === 500 ? 'Something went wrong' : 'Bad request' });
  });
  return app;
}
