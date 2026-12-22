// P5 exit (ND-4): import, define, run, review the version against that run, run again, see the label change.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { once } = require('node:events');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const pg = require('pg');
const { loadMigrations, migrate } = require('../../../db/migrate.js');
const { addAccount } = require('../src/accounts.js');
const { createApp } = require('../src/app.js');
const { runOne } = require('../src/runner.js');

const url = process.env.TEST_DATABASE_URL;
const skip = !url && !process.env.CI ? 'set TEST_DATABASE_URL to a throwaway database' : false;

const code = (value) => ({ coding: [{ system: 's', code: value }] });
const bundle = {
  resourceType: 'Bundle',
  entry: Array.from({ length: 12 }, (_, i) => `R-${i}`).flatMap((id) => {
    const subject = { reference: `Patient/${id}` };
    return [
      { resourceType: 'Patient', id },
      { resourceType: 'Condition', id: `${id}a`, subject, code: code('1'), onsetDateTime: '2020-01-01' },
      { resourceType: 'MedicationRequest', id: `${id}b`, subject, medicationCodeableConcept: code('2'), authoredOn: '2020-02-01' },
    ];
  }).map((resource) => ({ resource })),
};

test('end to end: a version is reviewed, pinned to a run, and a new run asks for revalidation', { skip }, async () => {
  assert.ok(url, 'TEST_DATABASE_URL is not set');
  const db = new pg.Client({ connectionString: url });
  await db.connect();
  const schema = `registry_e2e_${process.pid}_${Date.now()}`;
  const password = 'long-test-password';
  const server = createApp({ db, username: 'shared', password }).listen(0, '127.0.0.1');
  await once(server, 'listening');
  try {
    await db.query(`CREATE SCHEMA ${schema}`);
    await db.query(`SET search_path TO ${schema}`);
    await migrate(db, await loadMigrations(pathToFileURL(path.join(__dirname, '../../../db/migrations/'))));
    for (const [name, role] of [['ann', 'user'], ['ben', 'reviewer'], ['cy', 'user']]) {
      await addAccount(db, { name, role, password }, 'shared');
    }
    const call = (cookie, route, body) => fetch(`http://127.0.0.1:${server.address().port}${route}`, {
      method: body ? 'POST' : 'GET', headers: { 'content-type': 'application/json', cookie }, body: body && JSON.stringify(body),
    });
    const [ann, ben, cy] = await Promise.all(['ann', 'ben', 'cy'].map(async (username) => (
      (await call('', '/api/sign-in', { username, password })).headers.get('set-cookie').split(';')[0])));
    const json = async (...args) => (await call(...args)).json();

    const { batch } = await json(ann, '/api/batches', { dataKind: 'synthetic', batchName: 'registry_e2e', bundle });
    await runOne(db);
    const definition = { a: { system: 's', code: '1' }, b: { system: 's', code: '2' } };
    const { id } = await json(ann, '/api/patterns', { name: 'demo', definition });
    const run = async () => {
      assert.equal((await call(ann, `/api/patterns/${id}/versions/1/runs`, { batch })).status, 202);
      await runOne(db);
      return (await json(ben, `/api/patterns/${id}/reviews`)).runs[0];
    };
    const label = async () => (await json(ben, `/api/patterns/${id}/reviews`)).labels[0].label;

    const first = await run();
    assert.equal(await label(), 'draft');
    const registry = await json(ben, '/api/registry');
    assert.deepEqual([registry.canReview, registry.patterns.map((p) => p.owner)], [true, ['ann']]);
    assert.deepEqual([registry.patterns[0].mine, (await json(ann, '/api/registry')).patterns[0].mine], [false, true]);
    assert.deepEqual(await json(cy, '/api/registry'), { canReview: false, patterns: [] });

    const review = await call(ben, `/api/patterns/${id}/versions/1/reviews`, { run: first.id, decision: 'verified' });
    assert.equal(review.status, 201);
    assert.equal(await label(), 'human verified');

    const second = await run();
    assert.notEqual(second.id, first.id);
    assert.equal(await label(), 'revalidation required');
    const { reviews, runs } = await json(ben, `/api/patterns/${id}/reviews`);
    assert.deepEqual([reviews[0].runId, runs.length], [first.id, 2]); // the review stays on the run it saw
  } finally {
    server.close();
    await db.query(`DROP SCHEMA IF EXISTS ${schema} CASCADE`);
    await db.end();
  }
});
