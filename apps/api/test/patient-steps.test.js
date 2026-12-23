const { pathToFileURL } = require('node:url');
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { once } = require('node:events');
const pg = require('pg');
const { loadMigrations, migrate } = require('../../../db/migrate.js');
const { createApp } = require('../src/app.js');
const { runOne } = require('../src/runner.js');
const { definePattern } = require('../../../packages/core/patterns/definition.js');
const { patientSteps } = require('../../../packages/core/patterns/patient-steps.js');

const url = process.env.TEST_DATABASE_URL;
const skip = !url && !process.env.CI ? 'set TEST_DATABASE_URL to a throwaway database' : false;

const step = (code) => ({ system: 's', code });
const chain = definePattern({ steps: [step('A'), { absent: step('X') }, step('B'), step('C')] }).definition;
const seen = (a, b, c, x = [], lastSeen = '2021-01-01') => patientSteps(
  { a, b, rest: [c], lastSeen, absent: [{ after: 0, times: x }] }, chain);
const short = (found) => found.steps.map((s) => `${s.status}${s.elsewhere ? ' elsewhere' : ''}`);

test('each step is recorded, not recorded or unknown', () => {
  const all = seen(['2020-01-01'], ['2020-02-01'], ['2020-03-01']);
  assert.equal(all.outcome, 'B after A');
  assert.deepEqual(short(all), ['recorded', 'not recorded', 'recorded', 'recorded']);
  assert.deepEqual(all.steps.map((s) => s.day), ['2020-01-01', undefined, '2020-02-01', '2020-03-01']);
  // The excluded element between A and B.
  assert.equal(seen(['2020-01-01'], ['2020-02-01'], [], ['2020-01-15']).steps[1].status, 'recorded');
  // B outside its window is not "never recorded"; its excluded gap is still looked at.
  assert.deepEqual(short(seen(['2020-01-01'], ['2020-09-01'], [])),
    ['recorded', 'not recorded', 'not recorded elsewhere', 'not recorded']);
  // An undated B is unknown, and so is the gap before it.
  assert.deepEqual(short(seen(['2020-01-01'], [null], [])), ['recorded', 'unknown', 'unknown', 'not recorded']);
  // An undated C says nothing about the gap between A and B.
  assert.deepEqual(short(seen(['2020-01-01'], ['2020-02-01'], [null])), ['recorded', 'not recorded', 'recorded', 'unknown']);
  const none = seen([], ['2020-02-01'], []);
  assert.equal(none.outcome, null);
  assert.deepEqual(short(none), ['not recorded', 'unknown', 'not recorded elsewhere', 'not recorded']);
});

test('patient steps route: own pattern, one patient', { skip }, async () => {
  const db = new pg.Client({ connectionString: url });
  await db.connect();
  const schema = `patient_steps_test_${process.pid}_${Date.now()}`;
  const account = { username: 'tester', password: 'long-test-password' };
  const server = createApp({ db, ...account }).listen(0, '127.0.0.1');
  await once(server, 'listening');
  try {
    await db.query(`CREATE SCHEMA ${schema}`);
    await db.query(`SET search_path TO ${schema}`);
    await migrate(db, await loadMigrations(pathToFileURL(`${__dirname}/`.concat('../../../db/migrations/'))));
    let cookie = '';
    const call = (route, body) => fetch(`http://127.0.0.1:${server.address().port}${route}`, {
      method: body ? 'POST' : 'GET', headers: { 'content-type': 'application/json', cookie }, body: body && JSON.stringify(body),
    });
    cookie = (await call('/api/sign-in', account)).headers.get('set-cookie').split(';')[0];
    const condition = (id, patient, code, date) => ({ resourceType: 'Condition', id, subject: { reference: `Patient/${patient}` },
      code: { coding: [{ system: 's', code }] }, onsetDateTime: date });
    const entry = [{ resourceType: 'Patient', id: 'p' }, { resourceType: 'Patient', id: 'q' },
      condition('1', 'p', 'A', '2020-01-01'), condition('2', 'p', 'B', '2020-02-01'), condition('3', 'q', 'B', '2020-02-01'),
    ].map((resource) => ({ resource }));
    const { batch } = await (await call('/api/batches',
      { dataKind: 'synthetic', batchName: 'steps', bundle: { resourceType: 'Bundle', entry } })).json();
    await runOne(db);
    const { id } = await (await call('/api/patterns', { name: 'A then B', definition: { a: step('A'), b: step('B') } })).json();
    const read = (patient, pattern = id) => call(`/api/batches/${batch}/patients/${patient}/patterns/${pattern}/versions/1`);
    const found = await (await read('p')).json();
    assert.deepEqual([found.outcome, ...found.steps.map((s) => s.day?.slice(0, 10))], ['B after A', '2020-01-01', '2020-02-01']);
    assert.equal((await (await read('q')).json()).outcome, null); // only its own records
    assert.equal((await read('nobody')).status, 404);
    assert.equal((await read('p', 999)).status, 404);
  } finally {
    server.close();
    await db.query(`DROP SCHEMA IF EXISTS ${schema} CASCADE`);
    await db.end();
  }
});
