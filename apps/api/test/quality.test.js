const { pathToFileURL } = require('node:url');
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { once } = require('node:events');
const pg = require('pg');
const { loadMigrations, migrate } = require('../../../db/migrate.js');
const { createApp } = require('../src/app.js');
const { runOne } = require('../src/runner.js');

const url = process.env.TEST_DATABASE_URL;
const skip = !url && !process.env.CI ? 'set TEST_DATABASE_URL to a throwaway database' : false;

test('quality route: gaps by resource type, small groups hidden, none shown as 0', { skip }, async () => {
  assert.ok(url, 'TEST_DATABASE_URL is not set');
  const db = new pg.Client({ connectionString: url });
  await db.connect();
  const schema = `quality_test_${process.pid}_${Date.now()}`;
  const account = { username: 'tester', password: 'long-test-password' };
  const server = createApp({ db, ...account }).listen(0, '127.0.0.1');
  await once(server, 'listening');
  try {
    await db.query(`CREATE SCHEMA ${schema}`);
    await db.query(`SET search_path TO ${schema}`);
    await migrate(db, await loadMigrations(pathToFileURL(`${__dirname}/`.concat('../../../db/migrations/'))));
    let cookie = '';
    const call = (path, body) => fetch(`http://127.0.0.1:${server.address().port}${path}`, {
      method: body ? 'POST' : 'GET', headers: { 'content-type': 'application/json', cookie }, body: body && JSON.stringify(body),
    });
    cookie = (await call('/api/sign-in', account)).headers.get('set-cookie').split(';')[0];
    await db.query("INSERT INTO concept (system, code, display) VALUES ('http://snomed.info/sct', 'A', 'Alpha')");
    // Also: a repeat of the named record and a month-dated result (in mg or g) for 6, some with no unit for 5.
    // 10 patients: all have a named, dated code; the first 6 also an unnamed local code with no date; 2 have no code.
    const entry = Array.from({ length: 10 }, (_, i) => {
      const condition = (id, extra) => ({ resource: {
        resourceType: 'Condition', id: `${id}${i}`, subject: { reference: `Patient/p${i}` }, ...extra,
      } });
      const coded = (system, code) => ({ code: { coding: [{ system, code }] } });
      return [
        { resource: { resourceType: 'Patient', id: `p${i}` } },
        condition('a', { ...coded('http://snomed.info/sct', 'A'), onsetDateTime: '2020-01-01' }),
        ...(i < 6 ? [condition('b', coded('local', 'B'))] : []),
        ...(i < 2 ? [condition('c', { onsetDateTime: '2020' })] : []),
        ...(i < 6 ? [condition('d', { ...coded('http://snomed.info/sct', 'A'), onsetDateTime: '2020-01-01' })] : []),
        ...[['u', i < 3 ? 'mg' : 'g', i < 6], ['n', undefined, i < 5]].filter((o) => o[2]).map(([id, unit]) => ({ resource: {
          resourceType: 'Observation', id: `${id}${i}`, subject: { reference: `Patient/p${i}` }, ...coded('http://loinc.org', 'L'),
          effectiveDateTime: '2020-01', valueQuantity: { value: 1, unit },
        } })),
      ];
    }).flat();
    const { batch } = await (await call('/api/batches',
      { dataKind: 'synthetic', batchName: 'q', bundle: { resourceType: 'Bundle', entry } })).json();
    await runOne(db);
    const { types: [conditions, observations], labUnits, followUp, density, coverage } = await (await call(`/api/batches/${batch}/quality`)).json();
    const [six, none] = [{ records: 6, patients: 6 }, { records: 0, patients: 0 }];
    assert.deepEqual(conditions, {
      resourceType: 'Condition', all: { records: 24, patients: 10 }, missingDate: six,
      missingCode: { records: null, patients: '<5' }, missingName: six, unknownSystem: six, duplicates: six,
      precision: null, // the year-only group is small
    });
    assert.deepEqual([observations.duplicates, observations.precision], [none,
      { year: none, month: { records: 11, patients: 6 }, day: none, time: none }]);
    assert.deepEqual(labUnits, {
      missing: { records: 5, patients: 5 },
      mixed: [{ system: 'http://loinc.org', code: 'L', meaning: null, units: ['g', 'mg'], patients: 6 }],
    });
    // One day-dated condition day per patient; month-dated results have unknown follow-up.
    const bands = (unknown, oneDay) => ({ unknown, oneDay, underYear: 0, yearOrMore: 0 });
    assert.deepEqual(followUp.map((f) => f.bands).sort((a, b) => a.unknown - b.unknown), [bands(0, 10), bands(6, 0)]);
    assert.deepEqual(density, { under10: 10, under100: 0, more: 0 });
    assert.equal(coverage.length, 2);
    assert.ok(coverage.every((c) => c.years === null || c.years.every((y) => y.patients >= 5)));
    assert.equal((await call('/api/batches/999/quality')).status, 404);
  } finally {
    server.close();
    await db.query(`DROP SCHEMA IF EXISTS ${schema} CASCADE`);
    await db.end();
  }
});
