const express = require('express');
const { PROVIDERS, askModel } = require('./ai-provider.js');
const { addJob } = require('./jobs.js');

const KEY = /^[\x21-\x7e]{8,500}$/; // printable, no spaces: it is sent in a header
const MODEL = /^[A-Za-z0-9._:/-]{3,100}$/;

// The saved settings, key included. For server code only; publicSettings is what may leave.
async function readSettings(db) {
  const { rows } = await db.query("SELECT key, value FROM app_setting WHERE key LIKE 'ai.%'");
  const saved = Object.fromEntries(rows.map((r) => [r.key.slice(3), r.value]));
  // Off unless an admin has turned it on (ND-21).
  return { enabled: saved.enabled === 'true', provider: saved.provider ?? 'openrouter',
    apiKey: saved.apiKey ?? '', model: saved.model ?? '' };
}

function publicSettings({ apiKey, ...rest }) {
  return { ...rest, hasKey: !!apiKey, keyLast4: apiKey.length >= 12 ? apiKey.slice(-4) : '',
    providers: Object.entries(PROVIDERS).map(([id, { label, hint }]) => ({ id, label, hint })) };
}

// An empty key or model keeps the saved one. A new provider needs both again, so a key never moves host.
async function saveSettings(db, body, now) {
  const { enabled = now.enabled, provider = now.provider, apiKey = '', model = '' } = body ?? {};
  const refuse = (message) => { throw Object.assign(new Error(message), { status: 400 }); };
  if (typeof enabled !== 'boolean') refuse('enabled must be true or false');
  if (!Object.hasOwn(PROVIDERS, provider)) refuse('Unknown provider');
  if (apiKey !== '' && !(typeof apiKey === 'string' && KEY.test(apiKey))) refuse('The key needs 8 to 500 characters with no spaces');
  if (model !== '' && !(typeof model === 'string' && MODEL.test(model))) refuse('The model name has characters a model name cannot have');
  if (provider !== now.provider && now.apiKey && (!apiKey || !model)) refuse("A new provider needs that provider's key and model");
  const next = { enabled, provider, apiKey: apiKey || now.apiKey, model: model || now.model };
  // One statement, so a key is never saved against the wrong provider.
  await db.query(
    `INSERT INTO app_setting (key, value) SELECT * FROM unnest($1::text[], $2::text[])
     ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value, updated_at = now()`,
    [Object.keys(next).map((k) => `ai.${k}`), Object.values(next).map(String)]);
  return next;
}

// A model call is a job (rule 10). This one sends a fixed sentence and no data.
const aiTestJob = (fetchImpl) => ({
  total: () => 1,
  chunk: async (_i, _p, _soFar, db) => {
    const settings = await readSettings(db);
    if (!settings.enabled) return { ok: false, model: settings.model, error: 'AI is off' }; // turned off while queued
    try {
      await askModel(settings, { system: 'This is a connection test.', user: 'Reply OK', maxTokens: 50 }, fetchImpl);
      return { ok: true, model: settings.model };
    } catch (error) {
      return { ok: false, model: settings.model, error: error.message };
    }
  },
  result: (soFar) => soFar,
});

// The settings are the whole app's, so only an admin reads or changes them.
function aiRouter(db) {
  const router = express.Router();
  const admin = (req, res, next) => (res.locals.roles.includes('admin')
    ? next() : void res.status(403).json({ error: 'Only an admin can change AI settings' }));
  router.use('/api/ai', (_req, res, next) => { res.set('cache-control', 'no-store'); next(); });

  router.get('/api/ai/settings', admin, async (_req, res) => {
    res.json(publicSettings(await readSettings(db)));
  });

  router.post('/api/ai/settings', admin, express.json({ limit: '2kb' }), async (req, res) => {
    let next;
    try {
      next = await saveSettings(db, req.body, await readSettings(db));
    } catch (error) {
      if (error.status !== 400) throw error;
      return void res.status(400).json({ error: error.message });
    }
    res.locals.auditDetail = { enabled: next.enabled, provider: next.provider, model: next.model, newKey: !!req.body?.apiKey };
    res.json(publicSettings(next));
  });

  router.post('/api/ai/test', admin, async (_req, res) => {
    const { enabled, apiKey, model, provider } = await readSettings(db);
    if (!enabled) return void res.status(409).json({ error: 'AI is off' });
    if (!apiKey || !model) return void res.status(409).json({ error: 'Save a key and a model first' });
    const job = await addJob(db, res.locals.user, 'ai-test');
    res.locals.auditDetail = { job, provider, model };
    res.status(202).json({ job });
  });

  return router;
}

module.exports = { aiRouter, aiTestJob, readSettings };
