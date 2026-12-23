const { test } = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const pg = require('pg');
const { loadMigrations, migrate } = require('../../../db/migrate.js');
const { buildFixture } = require('../../../packages/core/fixture/syn001.js');
const { DEFAULT_DIAGNOSIS_CLASSES } = require('../../../packages/core/elements/classify.js');
const { upload } = require('./upload.js');
const { countBatch, readElements, readUnidentified } = require('../src/elements.js');
const { addJob } = require('../src/jobs.js');
const { runOne } = require('../src/runner.js');

const url = process.env.TEST_DATABASE_URL;
const skip = !url && !process.env.CI ? 'set TEST_DATABASE_URL to a throwaway database' : false;

test('import builds one element record per record, time kinds apart', { skip }, async () => {
  assert.ok(url, 'TEST_DATABASE_URL is not set');
  const db = new pg.Client({ connectionString: url });
  await db.connect();
  const schema = `element_test_${process.pid}_${Date.now()}`;
  try {
    await db.query(`CREATE SCHEMA ${schema}`);
    await db.query(`SET search_path TO ${schema}`);
    await migrate(db, await loadMigrations(pathToFileURL(path.join(__dirname, '../../../db/migrations/'))));
    const batch = await upload(db, 'ann', 'synthetic', 'demo', 246, buildFixture());
    await addJob(db, 'ann', 'import', { batch, parts: 1, count: 246 });
    await runOne(db);
    const { rows } = await db.query(
      `SELECT count(*)::int AS records, count(DISTINCT (system, code)) FILTER (WHERE code IS NOT NULL)::int AS elements,
              count(*) FILTER (WHERE code IS NULL)::int AS unidentified FROM element_record`);
    assert.deepEqual(rows[0], { records: 245, elements: 21, unidentified: 1 });
    const kinds = await db.query(
      'SELECT DISTINCT resource_type, time_kind FROM element_record ORDER BY 1');
    assert.deepEqual(kinds.rows.map((r) => `${r.resource_type}:${r.time_kind}`),
      ['Condition:onset', 'Immunization:effective', 'MedicationRequest:recorded', 'Observation:effective', 'Procedure:effective']);
    // 21 elements; the default diagnosis view is 3 of them (R1).
    assert.equal((await readElements(db, batch)).length, 21);
    // Every count comes from one source and agrees (R4). Part F is one data point with 2 copies.
    const totals = await countBatch(db, batch);
    assert.deepEqual(totals, { records: 245, dataPoints: 244, patients: 1, elements: 21 });
    const listed = await readElements(db, batch);
    const sum = (word) => listed.reduce((n, e) => n + e[word], 0);
    // The one record outside the element list is the unidentified one.
    assert.deepEqual([sum('records') + 1, sum('dataPoints') + 1], [totals.records, totals.dataPoints]);
    const lisinopril = listed.find((e) => e.code === '314076');
    assert.deepEqual([lisinopril.records, lisinopril.dataPoints, lisinopril.patients], [3, 2, 1]);
    await db.query('CREATE TABLE snomed_concept (code text, display text, source text)');
    await db.query("INSERT INTO snomed_concept VALUES ('59621000', 'Placeholder shared', 't')");
    const view = await readElements(db, batch, { classes: DEFAULT_DIAGNOSIS_CLASSES });
    assert.deepEqual(view.map((e) => [e.code, e.meaning]),
      [['271737000', null], ['59621000', 'Placeholder shared'], ['72892002', null]]);
    assert.deepEqual(view.map((e) => e.identified), [false, true, false]);
    // Unidentified data is grouped with its count, dates and a note (R5): one group has no code, the rest no name.
    const unidentified = await readUnidentified(db, batch);
    const [noCode, ...noName] = unidentified;
    assert.deepEqual([noCode.reason, noCode.resourceType, noCode.records, noCode.dataPoints, noCode.patients],
      ['no code', 'MedicationRequest', 1, 1, 1]);
    assert.deepEqual(noCode.dates, [{ timeKind: 'recorded', dataPoints: 1, first: '2020-06-01', last: '2020-06-01' }]);
    assert.ok(noCode.note);
    // 21 elements, of which only the one with a loaded name is left out.
    assert.equal(noName.length, 20);
    assert.ok(noName.every((g) => g.reason === 'no name' && g.code !== '59621000'));
  } finally {
    await db.query(`DROP SCHEMA IF EXISTS ${schema} CASCADE`);
    await db.end();
  }
});

test('import keeps encounter class and dates apart from element records', { skip }, async () => {
  assert.ok(url, 'TEST_DATABASE_URL is not set');
  const db = new pg.Client({ connectionString: url });
  await db.connect();
  const schema = `encounter_test_${process.pid}_${Date.now()}`;
  try {
    await db.query(`CREATE SCHEMA ${schema}`);
    await db.query(`SET search_path TO ${schema}`);
    await migrate(db, await loadMigrations(pathToFileURL(path.join(__dirname, '../../../db/migrations/'))));
    const subject = { reference: 'Patient/p1' };
    const bundle = { resourceType: 'Bundle', entry: [
      { resourceType: 'Patient', id: 'p1' },
      { resourceType: 'Encounter', id: 'e1', subject, class: { code: 'IMP' }, period: { start: '2020-01-01', end: '2020-01-04' } },
      { resourceType: 'Encounter', id: 'e2', subject },
    ].map((resource) => ({ resource })) };
    const batch = await upload(db, 'ann', 'synthetic', 'visits', 3, bundle);
    await addJob(db, 'ann', 'import', { batch, parts: 1, count: 3 });
    await runOne(db);
    const { rows } = await db.query(
      'SELECT patient_id, class, time_start, time_end FROM encounter_record ORDER BY resource_id');
    assert.deepEqual(rows, [{ patient_id: 'p1', class: 'IMP', time_start: '2020-01-01', time_end: '2020-01-04' },
      { patient_id: 'p1', class: null, time_start: null, time_end: null }]);
    assert.equal((await db.query('SELECT count(*)::int AS n FROM element_record')).rows[0].n, 0);
  } finally {
    await db.query(`DROP SCHEMA IF EXISTS ${schema} CASCADE`);
    await db.end();
  }
});

test('import keeps stated reason and encounter links, once, and they go with an unfinished batch', { skip: !process.env.TEST_DATABASE_URL && !process.env.CI ? 'set TEST_DATABASE_URL' : false }, async () => {
  const pg = require('pg');
  const { pathToFileURL } = require('node:url');
  const { loadMigrations, migrate } = require('../../../db/migrate.js');
  const { buildElements } = require('../src/elements.js');
  const db = new pg.Client({ connectionString: process.env.TEST_DATABASE_URL });
  await db.connect();
  const schema = `record_link_test_${process.pid}_${Date.now()}`;
  try {
    await db.query(`CREATE SCHEMA ${schema}`);
    await db.query(`SET search_path TO ${schema}`);
    await migrate(db, await loadMigrations(pathToFileURL(`${__dirname}/`.concat('../../../db/migrations/'))));
    const { rows: [batch] } = await db.query(
      "INSERT INTO batch (owner, data_kind, name, suffix, resource_count) VALUES ('t', 'synthetic', 'l', 'l', 2) RETURNING id");
    const subject = { reference: 'Patient/p' };
    const resources = [{
      resourceType: 'Procedure', id: 'pr', subject, encounter: { reference: 'Encounter/e' },
      reasonReference: [{ reference: 'Condition/c' }, { reference: 'urn:uuid:gone' }, { reference: 'DiagnosticReport/d' }],
      reasonCode: [{ coding: [{ system: 's', code: '1' }, { display: 'no code' }] }],
    }, { resourceType: 'Condition', id: 'c', subject }];
    await buildElements(db, batch, resources);
    await buildElements(db, batch, resources);
    const { rows } = await db.query(
      'SELECT link_type, target_type, target_id, system, code FROM record_link ORDER BY link_type, target_type');
    assert.deepEqual(rows.map((r) => Object.values(r)), [
      ['encounter', 'Encounter', 'e', '', ''], ['reason', '', '', 's', '1'], ['reason', 'Condition', 'c', '', ''],
    ]);
    await db.query('DELETE FROM element_record');
    await db.query('DELETE FROM encounter_record');
    await db.query('DELETE FROM batch');
    assert.equal((await db.query('SELECT 1 FROM record_link')).rowCount, 0);
  } finally {
    await db.query(`DROP SCHEMA IF EXISTS ${schema} CASCADE`);
    await db.end();
  }
});
