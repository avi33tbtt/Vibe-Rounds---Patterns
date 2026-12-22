// Exit check of phase P16 (row P16.15): a built-in template runs from question to report, and each step gives the
// same counts as the tab that shows that analysis (ND-15).
const { pathToFileURL } = require('node:url');
const { test } = require('node:test');
const assert = require('node:assert/strict');
const pg = require('pg');
const express = require('express');
const { loadMigrations, migrate } = require('../../../db/migrate.js');
const { getJob } = require('../src/jobs.js');
const { runOne } = require('../src/runner.js');
const { storeResources } = require('../src/batches.js');
const { viewRouter } = require('../src/view-routes.js');
const { patternRouter } = require('../src/pattern-routes.js');
const { BUILT_IN } = require('../../../packages/core/research/builtins.js');

const url = process.env.TEST_DATABASE_URL;
const skip = !url && !process.env.CI ? 'set TEST_DATABASE_URL to a throwaway database' : false;

// The route of the tab that shows each operation.
const TAB = {
  coverage: 'population/coverage', overview: 'population/overview', burden: 'population/burden',
  labs: 'population/labs', heatmaps: 'population/groups', element: 'population/element',
  pairs: 'population/treatment-pairs', journey: 'medication-journey',
};

test('P16 exit: every built-in template agrees with the tabs, step by step, and reports it', { skip }, async () => {
  const db = new pg.Client({ connectionString: url });
  await db.connect();
  const schema = `p16exit_${process.pid}_${Date.now()}`;
  let server;
  try {
    await db.query(`CREATE SCHEMA ${schema}`);
    await db.query(`SET search_path TO ${schema}`);
    await migrate(db, await loadMigrations(pathToFileURL(`${__dirname}/`.concat('../../../db/migrations/'))));
    const { rows: [{ id: batch }] } = await db.query(
      `INSERT INTO batch (name, suffix, owner, data_kind, resource_count, state)
       VALUES ('e', 'e', 'ann', 'synthetic', 1, 'complete') RETURNING id`);
    // 70 patients over two chunks; the last one has no record. 40 have condition 1.
    const ids = Array.from({ length: 70 }, (_, i) => `p${String(i).padStart(2, '0')}`);
    const insert = (type, code, day, some, content = null) => db.query(
      `INSERT INTO element_record (batch_id, resource_type, resource_id, patient_id, system, code, time_kind,
         time_start, content)
       SELECT $1, $2, $3 || $4 || id, id, 's', $3, 'onset', $4, $6 FROM unnest($5::text[]) AS id`,
      [batch, type, code, day, some, content]);
    // Named, because unnamed elements are never paired.
    await db.query(`INSERT INTO concept (system, code, display) SELECT 's', c, 'Name ' || c
      FROM unnest(ARRAY['1', '2', 'drug', 'lab']) AS c`);
    await insert('Condition', '1', '2020-01-01', ids.slice(0, 40));
    await insert('Condition', '2', '2020-02-01', ids.slice(20, 69));
    await insert('MedicationRequest', 'drug', '2020-03-01', ids.slice(10, 50));
    await insert('Observation', 'lab', '2020-04-01', ids.slice(0, 35), '{"valueQuantity":{"value":1,"unit":"u"}}');
    await storeResources(db, { name: 'e', suffix: 'e' }, ids.map((id, i) => ({
      resourceType: 'Patient', id, gender: i % 2 ? 'female' : 'male', birthDate: '1970-01-01' })));

    const app = express();
    app.use((_req, res, next) => { res.locals.user = 'ann'; next(); });
    app.use(viewRouter(db));
    app.use(patternRouter(db));
    server = app.listen(0);
    const root = `http://localhost:${server.address().port}/api`;
    const start = async (path, body) => {
      const made = await fetch(`${root}/${path}`,
        { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });
      assert.equal(made.status, 202, path);
      const { job } = await made.json();
      await runOne(db);
      return (await getJob(db, job, 'ann')).result;
    };
    // The batch number is written differently by the two; it is not a count.
    const counts = ({ batch: _batch, ...rest }) => rest;
    const tab = async (op, element, filter) => {
      if (op === 'sequences') return start('pattern-discover', { batch, windowDays: 90 });
      const path = `batches/${batch}/${TAB[op]}`;
      return start(path, { filter, ...(op === 'element' && element) });
    };

    const condition = { system: 's', code: '1' };
    const lab = { system: 's', code: 'lab' };
    // The templates of a research category use steps with no tab of their own; phase P18 checks those.
    const tabbed = BUILT_IN.filter((t) => !t.category);
    for (const built of tabbed) {
      const slots = Object.fromEntries(built.slots.map(({ name }) => [name, name === 'lab' ? lab : condition]));
      const [element] = Object.values(slots);
      const ran = await start(`batches/${batch}/research/run`, { template: built, elements: slots });
      assert.equal(ran.feasibility.runnable, true, built.id);
      assert.ok(ran.steps.length, built.id);
      // A template with a slot counts the patients with that element: the same as filtering the tab by it.
      const filter = element ? { by: 'element', ...element } : null;
      for (const step of ran.steps) {
        const shown = await tab(step.op, element, filter);
        assert.deepEqual(counts(step.result), counts(shown), `${built.id}: ${step.op}`);
        // Agreement between two empty results would prove nothing.
        if (step.op === 'sequences') assert.ok(shown.chains.length);
        if (step.op === 'pairs') assert.ok(shown.pairs.length);
      }
    }
    const { runs } = await (await fetch(`${root}/batches/${batch}/research/runs`)).json();
    assert.equal(runs.length, tabbed.length);
    for (const run of runs) {
      const report = await fetch(`${root}/batches/${batch}/research/runs/${run.id}/report`);
      assert.equal(report.status, 200);
      assert.match(await report.text(), /Method and limits/);
    }
  } finally {
    server?.close();
    await db.query(`DROP SCHEMA IF EXISTS ${schema} CASCADE`);
    await db.end();
  }
});
