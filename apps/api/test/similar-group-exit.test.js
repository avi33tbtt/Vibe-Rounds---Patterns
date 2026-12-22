// Exit check of phase P13 (row P13.19): every lens gives a group, and every tab agrees on its size and shares.
const { pathToFileURL } = require('node:url');
const { test } = require('node:test');
const assert = require('node:assert/strict');
const pg = require('pg');
const { loadMigrations, migrate } = require('../../../db/migrate.js');
const { demoBundle } = require('../../../packages/core/fixture/demo.js');
const { buildElements } = require('../src/elements.js');
const { similarGroupJob, cleanRequest } = require('../src/similar-group.js');

const url = process.env.TEST_DATABASE_URL;
const skip = !url && !process.env.CI ? 'set TEST_DATABASE_URL to a throwaway database' : false;

const sum = (rows) => rows.reduce((n, r) => n + (r.patients ?? 0), 0);
const keyOf = (e) => `${e.system}|${e.code}`;
const RXNORM = 'http://www.nlm.nih.gov/research/umls/rxnorm';
const has = { lens: 'diagnosis', system: 'http://snomed.info/sct', code: '59621000' };
const a1c = { system: 'http://loinc.org', code: '4548-4' };
const drug = { system: RXNORM, code: '314076' };
const LENSES = [
  has,
  { lens: 'profile', elements: [{ system: has.system, code: has.code }], overlap: 0.3 },
  { lens: 'labValue', ...a1c, unit: '%', pick: 'latest', min: 6 },
  { lens: 'treatment', ...drug },
  { lens: 'sequence', elements: [{ system: has.system, code: has.code }, drug] },
];

test('group sizes and shares agree across tabs, for each way of matching', { skip }, async () => {
  assert.ok(url, 'TEST_DATABASE_URL is not set');
  const db = new pg.Client({ connectionString: url });
  await db.connect();
  const schema = `similar_exit_${process.pid}_${Date.now()}`;
  try {
    await db.query(`CREATE SCHEMA ${schema}`);
    await db.query(`SET search_path TO ${schema}`);
    await migrate(db, await loadMigrations(pathToFileURL(`${__dirname}/`.concat('../../../db/migrations/'))));
    const { rows: [{ id: batch }] } = await db.query(
      `INSERT INTO batch (name, suffix, owner, data_kind, resource_count, state)
       VALUES ('h', 'h', 'ann', 'synthetic', 1, 'complete') RETURNING id`);
    const resources = demoBundle().entry.map((e) => e.resource).filter((r) => r.resourceType !== 'Patient');
    await buildElements(db, { id: batch }, resources);

    for (const feature of LENSES) {
      const params = {
        batch, patients: 120, request: cleanRequest({ mode: 'all', features: [feature], split: { by: 'element', ...drug } }),
      };
      let state = null;
      for (let i = 0; i < similarGroupJob.total(params); i += 1) state = await similarGroupJob.chunk(i, params, state, db);
      const r = similarGroupJob.result(state, params);
      const size = r.patients;
      assert.ok(size >= 5, `${feature.lens} gives no group`);
      assert.equal(r.list.length, size);
      assert.equal(r.heatmap.patients.length, size);
      assert.equal(sum(r.perPatient), size);
      assert.equal(sum(r.demographics.sex), size);
      assert.equal(sum(r.demographics.age), size);
      assert.equal(sum(r.split.sides), size);
      for (const row of [...r.comorbidities, ...r.treatments.given]) {
        assert.equal(row.share, row.patients / size);
        const column = r.heatmap.elements.findIndex((e) => keyOf(e) === keyOf(row));
        if (column >= 0) assert.equal(r.heatmap.patients.filter((p) => p.has.includes(column)).length, row.patients);
      }
      for (const row of r.split.rows) {
        const listed = [...r.comorbidities, ...r.treatments.given].find((c) => keyOf(c) === keyOf(row));
        if (listed && row.cells.every((c) => c.patients !== null)) assert.equal(sum(row.cells), listed.patients);
      }
      for (const lab of r.labs) assert.ok(lab.patients === null || lab.patients <= size);
      assert.ok(r.treatments.order === null || r.treatments.order.any <= size);
    }
  } finally {
    await db.query(`DROP SCHEMA IF EXISTS ${schema} CASCADE`);
    await db.end();
  }
});
