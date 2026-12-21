const { pathToFileURL } = require('node:url');
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { once } = require('node:events');
const path = require('node:path');
const pg = require('pg');
const { loadMigrations, migrate } = require('../../../db/migrate.js');
const { buildFixture } = require('../../../packages/core/fixture/syn001.js');
const { createApp } = require('../src/app.js');
const { upload } = require('./upload.js');
const { addJob } = require('../src/jobs.js');
const { runOne } = require('../src/runner.js');

const url = process.env.TEST_DATABASE_URL;
const skip = !url && !process.env.CI ? 'set TEST_DATABASE_URL to a throwaway database' : false;

test('insight routes: matching ids, comorbidities, owner only, audited', { skip }, async () => {
  assert.ok(url, 'TEST_DATABASE_URL is not set');
  const db = new pg.Client({ connectionString: url });
  await db.connect();
  const schema = `insight_route_test_${process.pid}_${Date.now()}`;
  const account = { username: 'tester', password: 'long-test-password' };
  const server = createApp({ db, ...account }).listen(0, '127.0.0.1');
  await once(server, 'listening');
  try {
    await db.query(`CREATE SCHEMA ${schema}`);
    await db.query(`SET search_path TO ${schema}`);
    await migrate(db, await loadMigrations(pathToFileURL(path.join(__dirname, '../../../db/migrations/'))));
    const batch = await upload(db, 'tester', 'synthetic', 'demo', 246, buildFixture());
    await addJob(db, 'tester', 'import', { batch, parts: 1, count: 246 });
    await runOne(db);
    const other = await upload(db, 'someone', 'synthetic', 'theirs', 246, buildFixture());
    let cookie = '';
    const base = `http://127.0.0.1:${server.address().port}`;
    const post = (id, kind, body) => fetch(`${base}/api/batches/${id}/insights/${kind}`, {
      method: 'POST', headers: { cookie, 'content-type': 'application/json' }, body: JSON.stringify(body),
    });
    const condition = { system: 'http://snomed.info/sct', code: '59621000' };
    const body = { selected: [condition], mode: 'both' };
    assert.equal((await post(batch, 'patients', body)).status, 401);
    const signIn = await fetch(`${base}/api/sign-in`, {
      method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(account),
    });
    cookie = signIn.headers.get('set-cookie').split(';')[0];
    assert.equal((await post(other, 'patients', body)).status, 404);
    assert.equal((await post(batch, 'patients', { ...body, mode: 'either' })).status, 400);
    assert.equal((await post(batch, 'patients', { ...body, selected: [] })).status, 400);
    assert.equal((await post(batch, 'comorbidities', { ...body, selected: [{ system: 's', code: 'no' }] })).status, 404);

    assert.deepEqual(await (await post(batch, 'patients', body)).json(),
      { matched: 1, total: 1, offset: 0, patientIds: ['SYN-001'] });
    const { comorbidities } = await (await post(batch, 'comorbidities', body)).json();
    assert.ok(comorbidities.every((c) => c.code !== condition.code && c.patients === 1 && c.class));
    const found = comorbidities.find((c) => c.code === '271737000');
    assert.equal(found.group, 'diagnosis');
    const left = await (await post(batch, 'patients', { ...body, excluded: [found] })).json();
    assert.deepEqual([left.matched, left.total, left.patientIds], [1, 0, []]);

    const { rows } = await db.query("SELECT count(*)::int AS n FROM vrp_audit_log WHERE route LIKE '%insights%'");
    assert.equal(rows[0].n, 7); // the refusal before sign-in has no route name
  } finally {
    server.close();
    await db.query(`DROP SCHEMA IF EXISTS ${schema} CASCADE`);
    await db.end();
  }
});
