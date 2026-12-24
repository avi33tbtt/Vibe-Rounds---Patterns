const { pathToFileURL } = require('node:url');
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { once } = require('node:events');
const pg = require('pg');
const { loadMigrations, migrate } = require('../../../db/migrate.js');
const { createApp } = require('../src/app.js');
const { runOne } = require('../src/runner.js');
const { saveRun, listRuns } = require('../src/method-store.js');

const url = process.env.TEST_DATABASE_URL;
const skip = !url && !process.env.CI ? 'set TEST_DATABASE_URL to a throwaway database' : false;

test('source names are kept, old ones backfilled, and a batch is deleted only after its name is typed', { skip }, async () => {
  const db = new pg.Client({ connectionString: url });
  await db.connect();
  const schema = `batch_delete_test_${process.pid}_${Date.now()}`;
  const account = { username: 'tester', password: 'long-test-password' };
  const server = createApp({ db, ...account }).listen(0, '127.0.0.1');
  await once(server, 'listening');
  try {
    await db.query(`CREATE SCHEMA ${schema}`);
    await db.query(`SET search_path TO ${schema}`);
    const migrations = await loadMigrations(pathToFileURL(`${__dirname}/`.concat('../../../db/migrations/')));
    await migrate(db, migrations);
    let cookie = '';
    const call = (path, body) => fetch(`http://127.0.0.1:${server.address().port}${path}`, {
      method: body ? 'POST' : 'GET', headers: { 'content-type': 'application/json', cookie }, body: body && JSON.stringify(body),
    });
    cookie = (await call('/api/sign-in', account)).headers.get('set-cookie').split(';')[0];
    const bundle = { resourceType: 'Bundle', entry: [
      { resource: { resourceType: 'Patient', id: 'p1' } },
      { resource: { resourceType: 'Condition', id: 'c1', subject: { reference: 'Patient/p1' },
        code: { coding: [{ system: 's', code: 'A', display: 'Alpha from file' }] }, onsetDateTime: '2020-01-01' } },
      { resource: { resourceType: 'Procedure', id: 'pr', subject: { reference: 'Patient/p1' },
        reasonReference: [{ reference: 'Condition/c1' }] } },
    ] };
    const upload = async () => {
      const sent = await (await call('/api/batches', { dataKind: 'synthetic', batchName: 'gone', bundle })).json();
      await runOne(db);
      return sent.batch;
    };
    const batch = await upload();
    const name = async () => (await db.query("SELECT display FROM concept WHERE code = 'A'")).rows[0]?.display;
    assert.equal(await name(), 'Alpha from file');
    await db.query('DELETE FROM concept');
    await db.query(migrations.find((m) => m.name === '0019_names_from_source.sql').sql);
    assert.equal(await name(), 'Alpha from file');

    assert.deepEqual(await (await call(`/api/batches/${batch}/delete-plan`)).json(),
      { name: 'gone', patients: 1, records: 2, evidenceKept: 0 });
    const links = async () => (await db.query('SELECT count(*)::int AS n FROM record_link')).rows[0].n;
    assert.equal(await links(), 1);
    const run = { batch, owner: 'tester', method: 'm', version: 1, settings: { least: 5 }, seed: 1, result: {}, job: 999 };
    await saveRun(db, run);
    await saveRun(db, run);
    assert.equal((await listRuns(db, batch, 'tester', 'm')).length, 1);
    assert.equal((await listRuns(db, batch, 'other', 'm')).length, 0);
    assert.equal((await call(`/api/batches/${batch}/delete`, { confirm: 'wrong' })).status, 400);
    assert.equal((await call(`/api/batches/${batch}/delete`, { confirm: 'gone' })).status, 200);
    assert.deepEqual((await (await call('/api/batches')).json()).batches, []);
    const left = await db.query("SELECT to_regclass('fhir_patient_gone') AS t, (SELECT count(*)::int FROM element_record) AS n");
    assert.deepEqual(left.rows[0], { t: null, n: 0 });
    assert.equal(await links(), 0);
    assert.equal((await listRuns(db, batch, 'tester', 'm')).length, 0);
    const { rows: [tomb] } = await db.query('SELECT name, state, deleted_by FROM batch WHERE id = $1', [batch]);
    assert.deepEqual(tomb, { name: 'gone', state: 'deleted', deleted_by: 'tester' });
    // The name is free again.
    assert.notEqual(await upload(), batch);
  } finally {
    server.close();
    await db.query(`DROP SCHEMA IF EXISTS ${schema} CASCADE`);
    await db.end();
  }
});
