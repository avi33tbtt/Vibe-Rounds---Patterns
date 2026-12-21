const { test } = require('node:test');
const assert = require('node:assert/strict');
const { once } = require('node:events');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const pg = require('pg');
const { loadMigrations, migrate } = require('../../../db/migrate.js');
const { addAccount } = require('../src/accounts.js');
const { createApp } = require('../src/app.js');

const url = process.env.TEST_DATABASE_URL;
const skip = !url && !process.env.CI ? 'set TEST_DATABASE_URL to a throwaway database' : false;

test('reviews: second reviewer only, history kept, label follows the latest run (ND-4, ND-12, ND-24)', { skip }, async () => {
  assert.ok(url, 'TEST_DATABASE_URL is not set');
  const db = new pg.Client({ connectionString: url });
  await db.connect();
  const schema = `review_routes_${process.pid}_${Date.now()}`;
  const password = 'long-test-password';
  const server = createApp({ db, username: 'shared', password }).listen(0, '127.0.0.1');
  await once(server, 'listening');
  try {
    await db.query(`CREATE SCHEMA ${schema}`);
    await db.query(`SET search_path TO ${schema}`);
    await migrate(db, await loadMigrations(pathToFileURL(path.join(__dirname, '../../../db/migrations/'))));
    for (const [name, role] of [['ann', 'reviewer'], ['ben', 'reviewer'], ['cy', 'user']]) {
      await addAccount(db, { name, role, password }, 'shared');
    }
    const call = (cookie, route, body) => fetch(`http://127.0.0.1:${server.address().port}${route}`, {
      method: body ? 'POST' : 'GET', headers: { 'content-type': 'application/json', cookie }, body: body && JSON.stringify(body),
    });
    const [shared, ann, ben, cy] = await Promise.all(['shared', 'ann', 'ben', 'cy'].map(async (username) => (
      (await call('', '/api/sign-in', { username, password })).headers.get('set-cookie').split(';')[0])));

    const definition = { a: { system: 's', code: '1' }, b: { system: 's', code: '2' } };
    const { id } = await (await call(ann, '/api/patterns', { name: 'demo', definition })).json();
    await db.query("INSERT INTO batch (name, suffix, owner, data_kind, resource_count) VALUES ('b', 'b', 'ann', 'synthetic', 1)");
    const newRun = async () => (await db.query(
      `INSERT INTO evidence_run (owner, pattern_id, version, batch_id, result) VALUES ('ann', $1, 1, 1, '{"share": 0.5}') RETURNING id`,
      [id])).rows[0].id;
    const run = await newRun();
    const route = `/api/patterns/${id}/versions/1/reviews`;
    const review = (cookie, decision, extra = {}) => call(cookie, route, { run, decision, ...extra });
    const history = async () => (await call(ben, `/api/patterns/${id}/reviews`)).json();

    assert.equal((await review('', 'verified')).status, 401);
    assert.equal((await review(cy, 'rejected')).status, 404); // not theirs
    assert.equal((await review(ann, 'verified')).status, 403); // their own
    assert.equal((await review(shared, 'verified')).status, 403); // shared sign-in is nobody in particular
    assert.equal((await review(ben, 'confirmed')).status, 400);
    assert.equal((await review(ben, 'verified', { run: 999 })).status, 404);
    assert.equal((await review(ben, 'verified', { note: 'x'.repeat(501) })).status, 400);
    assert.deepEqual((await history()).labels, [{ version: 1, label: 'draft' }]);
    // Found in the run's batch: it cannot be verified there (ND-35).
    await db.query('UPDATE pattern SET found_in_batch = 1');
    assert.equal((await review(ben, 'verified')).status, 403);
    assert.equal((await history()).runs[0].discovery, true);
    await db.query('UPDATE pattern SET found_in_batch = NULL');

    assert.equal((await (await review(ben, 'verified', { note: 'checked' })).json()).label, 'human verified');
    await newRun();
    assert.equal((await history()).labels[0].label, 'revalidation required');
    assert.equal((await (await review(ann, 'needs investigation')).json()).label, 'needs investigation');
    const { reviews, runs } = await history();
    assert.deepEqual(reviews.map((r) => [r.reviewer, r.human, r.statistical, r.ai]),
      [['ann', 'needs investigation', 'computed', 'none'], ['ben', 'verified', 'computed', 'none']]);
    assert.equal(runs.length, 2);
    assert.equal((await call(cy, `/api/patterns/${id}/reviews`)).status, 404);
  } finally {
    server.close();
    await db.query(`DROP SCHEMA IF EXISTS ${schema} CASCADE`);
    await db.end();
  }
});
