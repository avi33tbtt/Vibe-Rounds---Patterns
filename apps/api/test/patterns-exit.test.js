// Exit check of phase P14 (row P14.11): the funnel, the branches, the discovered chains and lab steps give the same
// number of patients for the same thing (ND-15). The demo cohort: invented records, not clinical content.
const { pathToFileURL } = require('node:url');
const { test } = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const pg = require('pg');
const { loadMigrations, migrate } = require('../../../db/migrate.js');
const { demoBundle } = require('../../../packages/core/fixture/demo.js');
const { definePattern, stepsOf } = require('../../../packages/core/patterns/definition.js');
const { buildElements } = require('../src/elements.js');
const { patternEvidenceJob } = require('../src/pattern-evidence.js');
const { patternBranchesJob } = require('../src/pattern-branches.js');
const { patternDiscoverJob } = require('../src/pattern-discover.js');

const url = process.env.TEST_DATABASE_URL;
const skip = !url && !process.env.CI ? 'set TEST_DATABASE_URL to a throwaway database' : false;

const htn = { system: 'http://snomed.info/sct', code: '59621000' };
const lis = { system: 'http://www.nlm.nih.gov/research/umls/rxnorm', code: '314076' };
const ldl = { system: 'http://loinc.org', code: '18262-6' };

test('patterns exit: funnel, branches, discovery and lab steps agree', { skip }, async () => {
  assert.ok(url, 'TEST_DATABASE_URL is not set');
  const db = new pg.Client({ connectionString: url });
  await db.connect();
  const schema = `patterns_exit_${process.pid}_${Date.now()}`;
  try {
    await db.query(`CREATE SCHEMA ${schema}`);
    await db.query(`SET search_path TO ${schema}`);
    await migrate(db, await loadMigrations(pathToFileURL(path.join(__dirname, '../../../db/migrations/'))));
    const { rows: [batch] } = await db.query(
      `INSERT INTO batch (name, suffix, owner, data_kind, resource_count) VALUES ('e', 'e', 'ann', 'synthetic', 1) RETURNING id`);
    // The demo cohort, with every other patient's LDL flagged high by the "file".
    const resources = demoBundle().entry.map((e) => e.resource).filter((r) => r.resourceType !== 'Patient')
      .map((r, i) => (r.code?.coding[0].code === ldl.code && i % 2
        ? { ...r, interpretation: [{ coding: [{ code: 'H' }] }] } : r));
    await buildElements(db, batch, resources);
    const { rows: [{ n: patients }] } = await db.query('SELECT count(DISTINCT patient_id)::int AS n FROM element_record');

    const runJob = async (job, params) => {
      const p = { batch: batch.id, patients, ...params };
      let state = null;
      for (let i = 0; i < job.total(p); i += 1) state = JSON.parse(JSON.stringify(await job.chunk(i, p, state, db)));
      return job.result(state, p);
    };
    // The funnel of one definition, as a stored run would hold it.
    const funnelFor = async (definition) => {
      const { rows: [{ id }] } = await db.query("INSERT INTO pattern (owner, name) VALUES ('ann', 'x') RETURNING id");
      await db.query("INSERT INTO pattern_version (pattern_id, version, definition, hash) VALUES ($1, 1, $2, 'h')",
        [id, definition]);
      return (await runJob(patternEvidenceJob, { pattern: id, version: 1 })).funnel;
    };

    // Each discovered chain completes as many patients as the funnel of the pattern made of it.
    const { chains } = await runJob(patternDiscoverJob, { windowDays: 90 });
    const shown = chains.filter((c) => c.patients !== null);
    assert.ok(shown.length);
    for (const chain of shown) {
      const { definition } = definePattern({ steps: chain.steps.map(({ system, code }) => ({ system, code })) });
      assert.equal((await funnelFor(definition)).at(-1), chain.patients);
    }

    // The patients at each step of the branches are the funnel's, with a plain step and with a lab step.
    for (const last of [ldl, { ...ldl, is: 'above' }]) {
      const { definition } = definePattern({ steps: [htn, lis, last], windowDays: 365 });
      const funnel = await funnelFor(definition);
      assert.ok(funnel.every((n) => typeof n === 'number'), `the demo cohort gives a count at every step: ${funnel}`);
      for (const [i] of stepsOf(definition).entries()) {
        const { tree } = await runJob(patternBranchesJob, { definition, step: i + 1 });
        if (typeof funnel[i] === 'number') assert.equal(tree.patients, funnel[i], `step ${i + 1}`);
      }
    }

    // A lab step can only narrow the same step without its condition.
    const reaching = async (is) => (await funnelFor(definePattern({ a: htn, b: { ...ldl, ...(is && { is }) }, windowDays: 500 }).definition)).at(-1);
    const [any, above] = [await reaching(), await reaching('above')];
    assert.ok(typeof any === 'number' && typeof above === 'number' && above < any, `${above} of ${any}`);
  } finally {
    await db.query(`DROP SCHEMA IF EXISTS ${schema} CASCADE`);
    await db.end();
  }
});
