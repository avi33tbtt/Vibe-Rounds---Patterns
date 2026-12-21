import { createHash, timingSafeEqual } from 'node:crypto';
import express, { type Request, type Response, type NextFunction } from 'express';
import { createSession, readSession, revokeSession, type Db } from './sessions.ts';

export type AuthOptions = { db: Db; username?: string; password?: string; secureCookie?: boolean };

const COOKIE = 'vr_session';
const TTL = 8 * 60 * 60; // seconds; no sliding renewal
const MAX_TRIES = 5;
const WINDOW_MS = 15 * 60 * 1000;
export const MIN_PASSWORD = 12;

const digest = (s: string) => createHash('sha256').update(s).digest();
const same = (a: string, b: string) => timingSafeEqual(digest(a), digest(b));

function tokenFrom(req: Request): string | null {
  for (const part of (req.headers.cookie ?? '').split(';')) {
    const [name, value] = part.trim().split('=');
    if (name === COOKIE && value) return value;
  }
  return null;
}

// Sign-in routes, then a gate: every route added after this router needs a session (ND-27).
export function authRouter({ db, username, password, secureCookie = true }: AuthOptions) {
  const router = express.Router();
  const open = !!username && !!password && password.length >= MIN_PASSWORD;
  const tries = new Map<string, { n: number; until: number }>(); // per address, in memory
  const cookie = { httpOnly: true, sameSite: 'strict', secure: secureCookie, path: '/' } as const;

  router.post('/api/sign-in', express.json({ limit: '2kb' }), async (req, res) => {
    if (!open) return void res.status(503).json({ error: 'Sign-in is not set up' });
    const now = Date.now();
    for (const [key, t] of tries) if (t.until <= now) tries.delete(key);
    const address = req.ip ?? '';
    const t = tries.get(address) ?? { n: 0, until: now + WINDOW_MS };
    if (t.n >= MAX_TRIES) return void res.status(429).json({ error: 'Too many tries. Wait 15 minutes.' });
    t.n += 1; // counted before checking, cleared on success
    tries.set(address, t);

    const { username: u, password: p } = req.body ?? {};
    const userOk = same(typeof u === 'string' ? u : '', username!);
    const passwordOk = same(typeof p === 'string' ? p : '', password!);
    if (!userOk || !passwordOk) return void res.status(401).json({ error: 'Wrong user name or password' });

    tries.delete(address);
    const token = await createSession(db, username!, TTL);
    res.locals.user = username;
    res.cookie(COOKIE, token, { ...cookie, maxAge: TTL * 1000 });
    res.json({ user: username, role: 'admin' });
  });

  router.use(async (req: Request, res: Response, next: NextFunction) => {
    const token = tokenFrom(req);
    const user = open && token ? await readSession(db, token) : null;
    // A session made before APP_USERNAME changed no longer counts.
    if (!user || user !== username) return void res.status(401).json({ error: 'Sign in first' });
    res.locals.user = user;
    res.locals.token = token;
    next();
  });

  router.get('/api/me', (_req, res) => {
    res.json({ user: res.locals.user, role: 'admin' });
  });

  router.post('/api/sign-out', async (_req, res) => {
    await revokeSession(db, res.locals.token);
    res.clearCookie(COOKIE, cookie);
    res.json({ ok: true });
  });

  return router;
}
