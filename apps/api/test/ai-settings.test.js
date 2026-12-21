const { test } = require('node:test');
const assert = require('node:assert/strict');
const { once } = require('node:events');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const pg = require('pg');
const { loadMigrations, migrate } = require('../../../db/migrate.js');
const { addAccount } = require('../src/accounts.js');
const { aiTestJob } = require('../src/ai-settings.js');
const { createApp } = require('../src/app.js');
const { runOne } = require('../src/runner.js');

const url = process.env.TEST_DATABASE_URL;
const skip = !url && !process.env.CI ? 'set TEST_DATABASE_URL to a throwaway database' : false;

test('AI settings: admin only, the key never comes back, a new provider needs a new key (ND-32)', { skip }, async () => {
  assert.ok(url, 'TEST_DATABASE_URL is not set');
  const db = new pg.Client({ connectionString: url });
  await db.connect();
  const schema = `ai_settings_${process.pid}_${Date.now()}`;
  const password = 'long-test-password';
  const server = createApp({ db, username: 'boss', password }).listen(0, '127.0.0.1');
  await once(server, 'listening');
  try {
    await db.query(`CREATE SCHEMA ${schema}`);
    await db.query(`SET search_path TO ${schema}`);
    await migrate(db, await loadMigrations(pathToFileURL(path.join(__dirname, '../../../db/migrations/'))));
    await addAccount(db, { name: 'cy', role: 'user', password }, 'boss');
    const call = (cookie, route, body) => fetch(`http://127.0.0.1:${server.address().port}${route}`, {
      method: body ? 'POST' : 'GET', headers: { 'content-type': 'application/json', cookie }, body: body && JSON.stringify(body),
    });
    const [boss, cy] = await Promise.all(['boss', 'cy'].map(async (username) => (
      (await call('', '/api/sign-in', { username, password })).headers.get('set-cookie').split(';')[0])));
    const key = 'sk-test-0123456789abcd';

    assert.equal((await call('', '/api/ai/settings')).status, 401);
    assert.equal((await call(cy, '/api/ai/settings')).status, 403);
    assert.equal((await call(cy, '/api/ai/settings', { apiKey: key })).status, 403);
    assert.equal((await call(boss, '/api/ai/test', {})).status, 409);
    assert.equal((await (await call(boss, '/api/ai/settings')).json()).enabled, false); // off by default

    // Every screen's requests work with AI off, and again with AI on but broken (ND-21).
    const subject = { reference: 'Patient/P1' };
    const bundle = { resourceType: 'Bundle', entry: [{ resource: { resourceType: 'Patient', id: 'P1' } },
      { resource: { resourceType: 'Condition', id: 'c1', subject, code: { coding: [{ system: 's', code: '1' }] }, onsetDateTime: '2020-01-01' } }] };
    const { batch } = await (await call(boss, '/api/batches', { dataKind: 'synthetic', batchName: 'ai_off', bundle })).json();
    await runOne(db);
    const definition = { a: { system: 's', code: '1' }, b: { system: 's', code: '2' } };
    const { id } = await (await call(boss, '/api/patterns', { name: 'demo', definition })).json();
    const patient = ['', '/conditions-treatments', '/labs', '/treatment-pairs', '/timeline', '/events']
      .map((view) => `/api/batches/${batch}/patients/P1${view}`);
    const screens = ['/api/me', '/api/batches', `/api/batches/${batch}/elements`, `/api/batches/${batch}/patients`, ...patient,
      `/api/batches/${batch}/population/conditions-treatments`, '/api/patterns', `/api/patterns/${id}/runs`,
      '/api/registry', `/api/patterns/${id}/reviews`];
    const allWork = async () => {
      for (const route of screens) assert.equal((await call(boss, route)).status, 200, route);
    };
    await allWork();
    await call(boss, '/api/ai/settings', { enabled: true, apiKey: 'broken-key-000', model: 'no/model' });
    await allWork();
    await call(boss, '/api/ai/settings', { enabled: false });
    assert.equal((await call(boss, '/api/ai/test', {})).status, 409);
    assert.equal((await call(boss, '/api/ai/settings', { provider: 'evil' })).status, 400);
    const saved = await (await call(boss, '/api/ai/settings', { enabled: true, apiKey: key, model: 'a/b-model' })).text();
    assert.ok(!saved.includes(key) && saved.includes('"keyLast4":"abcd"'));
    assert.ok(!(await (await call(boss, '/api/ai/settings')).text()).includes(key));
    assert.equal((await call(boss, '/api/ai/settings', { provider: 'openai' })).status, 400);
    const { rows: audit } = await db.query('SELECT detail FROM vrp_audit_log');
    assert.ok(!JSON.stringify(audit).includes(key));

    // The provider is faked: it only ever sees its own host and the fixed sentence.
    const seen = [];
    const fake = async (to, options) => { seen.push([to, options]); return { ok: false, status: 401 }; };
    const { job } = await (await call(boss, '/api/ai/test', {})).json();
    await runOne(db, { 'ai-test': aiTestJob(fake) });
    const { result } = await (await call(boss, `/api/jobs/${job}`)).json();
    assert.deepEqual(result, { ok: false, model: 'a/b-model', error: 'OpenRouter answered with HTTP 401: the key was rejected' });
    assert.equal(seen[0][0], 'https://openrouter.ai/api/v1/chat/completions');
    assert.equal(seen[0][1].redirect, 'error');
  } finally {
    server.close();
    await db.query(`DROP SCHEMA IF EXISTS ${schema} CASCADE`);
    await db.end();
  }
});
