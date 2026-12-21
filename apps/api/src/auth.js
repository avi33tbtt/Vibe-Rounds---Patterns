const { createHash, timingSafeEqual } = require('node:crypto');
const express = require('express');
const { checkPassword, rolesOf } = require('./accounts.js');
const { createSession, readSession, revokeSession } = require('./sessions.js');

const COOKIE = 'vr_session';
const TTL = 8 * 60 * 60; // seconds; no sliding renewal
const MAX_TRIES = 5;
const WINDOW_MS = 15 * 60 * 1000;
const MIN_PASSWORD = 12;

const digest = (s) => createHash('sha256').update(s).digest();
const same = (a, b) => timingSafeEqual(digest(a), digest(b));

function tokenFrom(req) {
  for (const part of (req.headers.cookie ?? '').split(';')) {
    const [name, value] = part.trim().split('=');
    if (name === COOKIE && value) return value;
  }
  return null;
}

// Sign-in routes, then a gate: every route added after this router needs a session (ND-27).
// Two kinds of account: the shared one from the env file (admin) and named ones in the database (ND-31).
function authRouter({ db, username, password, secureCookie = true }) {
  const router = express.Router();
  const open = !!username && !!password && password.length >= MIN_PASSWORD;
  const tries = new Map(); // per address, in memory
  const cookie = { httpOnly: true, sameSite: 'strict', secure: secureCookie, path: '/' };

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
    const name = typeof u === 'string' ? u : '';
    const given = typeof p === 'string' ? p : '';
    const shared = same(name, username);
    const sharedOk = same(given, password);
    const namedOk = await checkPassword(db, name, given); // always run, so both kinds take as long
    const roles = shared ? (sharedOk ? ['admin'] : []) : (namedOk ? await rolesOf(db, name) : []);
    if (!roles.length) return void res.status(401).json({ error: 'Wrong user name or password' });

    tries.delete(address);
    const token = await createSession(db, name, TTL);
    res.locals.user = name;
    res.cookie(COOKIE, token, { ...cookie, maxAge: TTL * 1000 });
    res.json({ user: name, role: roles[0] });
  });

  router.use(async (req, res, next) => {
    const token = tokenFrom(req);
    const user = open && token ? await readSession(db, token) : null;
    // A session of a switched-off account, or of an earlier APP_USERNAME, no longer counts.
    const shared = user === username;
    const roles = shared ? ['admin'] : user ? await rolesOf(db, user) : [];
    if (!roles.length) return void res.status(401).json({ error: 'Sign in first' });
    res.locals.user = user;
    res.locals.roles = roles;
    res.locals.shared = shared;
    res.locals.token = token;
    next();
  });

  router.get('/api/me', (_req, res) => {
    res.json({ user: res.locals.user, role: res.locals.roles[0] });
  });

  router.post('/api/sign-out', async (_req, res) => {
    await revokeSession(db, res.locals.token);
    res.clearCookie(COOKIE, cookie);
    res.json({ ok: true });
  });

  return router;
}

module.exports = { MIN_PASSWORD, authRouter };
