const { pathToFileURL } = require('node:url');
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { once } = require('node:events');
const pg = require('pg');
const { loadMigrations, migrate } = require('../../../db/migrate.js');
const { createApp } = require('../src/app.js');
const { runOne } = require('../src/runner.js');
const { trajectoryOf } = require('../../../packages/core/elements/trajectory.js');

const url = process.env.TEST_DATABASE_URL;
const skip = !url && !process.env.CI ? 'set TEST_DATABASE_URL to a throwaway database' : false;

const element = (code, cls, kind = 'not set') => ({ system: 's', code, meaning: code, class: cls, kind });
const point = (code, time, more) => ({ system: 's', code, time_start: time, time_kind: 'effective', ...more });
const flagged = (code, time, flag) => point(code, time, { flag: { interpretation: [{ coding: [{ code: flag }] }] } });

test('trajectory: recorded, ended, first treatment and flag changes in order; unknown dates apart', () => {
  const found = trajectoryOf([
    element('dm', 'clinical condition'), element('drug', 'other finding', 'treatment'),
    element('a1c', 'other finding', 'investigation'), element('job', 'social determinant'),
  ], [
    point('dm', '2020-01-01', { time_kind: 'onset', time_end: '2022-01-01' }),
    point('drug', '2020-03-01'), point('drug', '2020-02-01'), point('drug', '2021'), point('job', '2019-01-01'),
    flagged('a1c', '2020-01-02', 'H'), flagged('a1c', '2020-06-01', 'H'), point('a1c', '2020-07-01'),
    flagged('a1c', '2021-01-01', 'N'),
  ]);
  assert.deepEqual(found.events.map((e) => [e.day, e.what, e.code, e.flag].filter(Boolean).join(' ')), [
    '2020-01-01 condition recorded dm', '2020-01-02 result flag a1c H', '2020-02-01 first treatment record drug',
    '2021-01-01 result flag a1c N', '2022-01-01 condition ended dm',
  ]);
  assert.deepEqual(found.undated.map((u) => [u.code, u.points]), [['drug', 1]]);
});

test('trajectory route: owner only, one patient', { skip }, async () => {
  const db = new pg.Client({ connectionString: url });
  await db.connect();
  const schema = `trajectory_test_${process.pid}_${Date.now()}`;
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
    const entry = [
      { resourceType: 'Patient', id: 'p' },
      { resourceType: 'Condition', id: 'c', subject: { reference: 'Patient/p' }, code: { coding: [{ system: 's', code: 'C' }] },
        onsetDateTime: '2020-01-01' },
    ].map((resource) => ({ resource }));
    const { batch } = await (await call('/api/batches',
      { dataKind: 'synthetic', batchName: 'path', bundle: { resourceType: 'Bundle', entry } })).json();
    await runOne(db);
    const body = await (await call(`/api/batches/${batch}/patients/p/trajectory`)).json();
    assert.deepEqual(body.events.map((e) => [e.day, e.what, e.timeKind]), [['2020-01-01', 'condition recorded', 'onset']]);
    assert.equal((await call(`/api/batches/${batch}/patients/nobody/trajectory`)).status, 404);
    assert.equal((await call('/api/batches/999/patients/p/trajectory')).status, 404);
  } finally {
    server.close();
    await db.query(`DROP SCHEMA IF EXISTS ${schema} CASCADE`);
    await db.end();
  }
});
