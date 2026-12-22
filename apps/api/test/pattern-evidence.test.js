const { pathToFileURL } = require('node:url');
const { test } = require('node:test');
const assert = require('node:assert/strict');
const pg = require('pg');
const { loadMigrations, migrate } = require('../../../db/migrate.js');
const { addJob, cancelJob, getJob } = require('../src/jobs.js');
const { runOne } = require('../src/runner.js');
const { patternEvidenceJob, funnelOf, gapsOf } = require('../src/pattern-evidence.js');
const { definePattern } = require('../../../packages/core/patterns/definition.js');
const { evidenceOf } = require('../../../packages/core/patterns/evidence.js');
const { generateCohort } = require('../../../packages/core/patterns/cohort.js');

const url = process.env.TEST_DATABASE_URL;
const skip = !url && !process.env.CI ? 'set TEST_DATABASE_URL to a throwaway database' : false;

test('evidence job: chunks add up, cancel and other owners store nothing, a rerun adds nothing (ND-2, ND-11, ND-18)', { skip }, async () => {
  assert.ok(url, 'TEST_DATABASE_URL is not set');
  const db = new pg.Client({ connectionString: url });
  await db.connect();
  const schema = `evidence_job_${process.pid}_${Date.now()}`;
  try {
    await db.query(`CREATE SCHEMA ${schema}`);
    await db.query(`SET search_path TO ${schema}`);
    await migrate(db, await loadMigrations(pathToFileURL(`${__dirname}/`.concat('../../../db/migrations/'))));
    const newBatch = async (suffix) => (await db.query(
      `INSERT INTO batch (name, suffix, owner, data_kind, resource_count) VALUES ($1, $1, 'ann', 'synthetic', 1) RETURNING id`, [suffix])).rows[0].id;
    const put = (batch, records) => db.query(
      `INSERT INTO element_record (batch_id, resource_type, resource_id, patient_id, system, code, time_kind, time_start, time_end)
       SELECT $1, x.resource_type, x.resource_id, x.patient_id, x.system, x.code, 'onset', x.time_start, x.time_end
       FROM jsonb_to_recordset($2::jsonb) AS x(resource_type text, resource_id text, patient_id text, system text, code text,
         time_start text, time_end text)`, [batch, JSON.stringify(records)]);
    const { definition, hash } = definePattern({ a: { system: 's', code: '1' }, b: { system: 's', code: '2' } });
    const newPattern = async (owner) => {
      const { rows: [{ id }] } = await db.query('INSERT INTO pattern (owner, name) VALUES ($1, $2) RETURNING id', [owner, 'p']);
      await db.query('INSERT INTO pattern_version (pattern_id, version, definition, hash) VALUES ($1, 1, $2, $3)', [id, definition, hash]);
      return id;
    };
    const runs = async () => (await db.query('SELECT * FROM evidence_run ORDER BY id')).rows;
    const states = async (batch, pattern, patients) => (await patternEvidenceJob.chunk(0, { pattern, version: 1, batch, patients }, undefined, db)).states;

    // 300 patients is 6 chunks. The stored result must equal working it out in one go.
    const cohort = generateCohort({ scenario: 'planted', patients: 300, seed: 3 });
    const big = await newBatch('big');
    await put(big, cohort.patients.flatMap((p) => [
      ...p.a.map((t) => ({ resource_type: 'Condition', resource_id: `${p.id}a`, patient_id: p.id, system: 's', code: '1', time_start: t })),
      ...p.b.map((t) => ({ resource_type: 'MedicationRequest', resource_id: `${p.id}b`, patient_id: p.id, system: 's', code: '2', time_start: t })),
      { resource_type: 'Encounter', resource_id: `${p.id}e`, patient_id: p.id, time_start: p.lastSeen },
    ]));
    const mine = await newPattern('ann');
    const run = await addJob(db, 'ann', 'pattern-evidence', { pattern: mine, version: 1, batch: big, patients: 300 });
    await runOne(db);
    const job = await getJob(db, run, 'ann');
    assert.deepEqual([job.state, job.progress, job.total], ['done', 6, 6]);
    const expected = evidenceOf(cohort.patients, definition);
    assert.deepEqual(job.result, { pattern: { id: mine, version: 1, hash }, batch: big, definition, ...expected,
      funnel: [expected.patientsWithA, expected.counts['B after A']], gaps: job.result.gaps });
    const [stored] = await runs();
    assert.deepEqual([stored.owner, stored.pattern_id, stored.version, stored.batch_id], ['ann', mine, 1, big]);
    assert.deepEqual(stored.result, { ...job.result, job: run });

    // Storing again for the same job adds nothing and is not an error.
    await patternEvidenceJob.store(db, job, job.result);
    assert.equal((await runs()).length, 1);

    // A cancel stops the job and stores nothing.
    const stop = await addJob(db, 'ann', 'pattern-evidence', { pattern: mine, version: 1, batch: big, patients: 300 });
    const cancelling = { ...patternEvidenceJob, chunk: async (...args) => {
      const state = await patternEvidenceJob.chunk(...args);
      await cancelJob(db, stop, 'ann');
      return state;
    } };
    await runOne(db, { 'pattern-evidence': cancelling });
    assert.equal((await getJob(db, stop, 'ann')).state, 'cancelled');
    assert.equal((await runs()).length, 1);

    // Someone else's pattern, or a version that is not there, fails and stores nothing.
    for (const params of [{ pattern: await newPattern('bob'), version: 1 }, { pattern: mine, version: 9 }]) {
      const bad = await addJob(db, 'ann', 'pattern-evidence', { ...params, batch: big, patients: 50 });
      await runOne(db);
      const failed = await getJob(db, bad, 'ann');
      assert.deepEqual([failed.state, failed.error], ['failed', 'The job failed']);
    }
    assert.equal((await runs()).length, 1);

    // A time that is not written down is never skipped: it makes the outcome "unknown" (ND-17).
    const small = await newBatch('small');
    const rec = (patient, code, start, end = null) => ({
      resource_type: 'Condition', resource_id: `${patient}-${code}-${start}`, patient_id: patient, system: 's', code, time_start: start, time_end: end,
    });
    const seen = (patient, date) => ({ resource_type: 'Encounter', resource_id: `${patient}-seen`, patient_id: patient, time_start: date });
    await put(small, [
      rec('h1', '1', '2020-01-01'), rec('h1', '2', null), seen('h1', '2021-01-01'), // B has no date
      rec('h2', '1', null), seen('h2', '2021-01-01'), // A has no date
      rec('h3', '1', '2020-01-01'), rec('h3', '2', '2020-02-01'),
      rec('h4', '1', '2020-01-01'), seen('h4', '2020-06-01'),
      rec('h5', '1', '2020-01-01'), seen('h5', '2020-01-15'),
      rec('h6', '2', '2020-01-01'), // B only, no A, so not in this pattern
      rec('h7', '1', '2020-01-01'), rec('h7', '9', '2020-01-02', '2020-08-01'), // the latest end time counts as last seen
    ]);
    assert.deepEqual(await states(small, mine, 7),
      ['unknown', 'unknown', 'B after A', 'no B recorded', 'insufficient follow-up', 'no B recorded']);

    // A chain of three: 20 start, 12 reach step 2, 6 reach step 3.
    const chain = await newBatch('chain');
    await put(chain, Array.from({ length: 20 }, (_, i) => [
      rec(`c${i}`, '1', '2020-01-01'), ...(i < 12 ? [rec(`c${i}`, '2', '2020-02-01')] : []),
      ...(i < 6 ? [rec(`c${i}`, '3', '2020-01-15'), rec(`c${i}`, '3', `2020-02-${11 + i}`)] : []), seen(`c${i}`, '2021-01-01'),
    ]).flat());
    const three = definePattern({ steps: ['1', '2', '3'].map((code) => ({ system: 's', code })) });
    const long = await newPattern('ann');
    await db.query('INSERT INTO pattern_version (pattern_id, version, definition, hash) VALUES ($1, 2, $2, $3)',
      [long, three.definition, three.hash]);
    const last = await addJob(db, 'ann', 'pattern-evidence', { pattern: long, version: 2, batch: chain, patients: 20 });
    await runOne(db);
    const { result } = await getJob(db, last, 'ann');
    assert.deepEqual(result.funnel, [20, 12, 6]);
    // Step 3 is taken from the first record not before step 2 (10 to 15 days), not the earlier one.
    assert.deepEqual(result.gaps, [{ q1: 31, median: 31, q3: 31 }, { q1: 11, median: 12, q3: 14 }]);
    // "Any of these": either element takes the step, the first of them counts, and an undated one is "unknown".
    const [x1, x2, x3] = ['1', '2', '3'].map((code) => ({ system: 's', code }));
    const either = definePattern({ a: x1, b: { anyOf: [x3, x2, x3] } });
    assert.deepEqual(either.definition.b, { anyOf: [x2, x3] });
    assert.equal(definePattern({ a: x1, b: { anyOf: [x2, x3] } }).hash, either.hash);
    assert.equal(definePattern({ a: x1, b: { anyOf: [x2] } }).hash, hash);
    for (const b of [{ anyOf: [] }, { anyOf: [x2, {}] }, { ...x2, anyOf: [x3] }, { anyOf: [x1, x2] }]) {
      assert.throws(() => definePattern({ a: x1, b }));
    }
    const any = await newBatch('any');
    await put(any, [
      rec('p1', '1', '2020-01-01'), rec('p1', '2', '2020-02-01'),
      rec('p2', '1', '2020-01-01'), rec('p2', '3', '2020-02-01'),
      rec('p3', '1', '2020-01-01'), rec('p3', '2', '2020-02-01'), rec('p3', '3', '2019-12-01'),
      rec('p4', '1', '2020-01-01'), rec('p4', '2', '2020-02-01'), rec('p4', '3', null),
      rec('p5', '1', '2020-01-01'), seen('p5', '2021-01-01'),
    ]);
    const or = await newPattern('ann');
    await db.query('INSERT INTO pattern_version (pattern_id, version, definition, hash) VALUES ($1, 2, $2, $3)',
      [or, either.definition, either.hash]);
    assert.deepEqual((await patternEvidenceJob.chunk(0, { pattern: or, version: 2, batch: any, patients: 5 }, undefined, db)).states,
      ['B after A', 'B after A', 'B before A', 'unknown', 'no B recorded']);

    // Absent steps: X between A and B, or after B, is its own outcome, and the funnel agrees with it.
    const [first, second, x] = ['1', '2', '9'].map((code) => ({ system: 's', code }));
    for (const steps of [[{ absent: x }, first, second], [first, { absent: x }], [first, { absent: second }, second],
      [first, { ...x, absent: x }, second], [first, { absent: null }, second]]) {
      assert.throws(() => definePattern({ steps }));
    }
    const none = definePattern({ steps: [first, { absent: x }, second] });
    assert.deepEqual([none.definition.absent, none.definition.type], [[{ after: 0, ...x }], 'a-then-b']);
    const merged = definePattern({ steps: [first, { absent: x }, { absent: x }, second] });
    assert.equal(merged.hash, none.hash);
    const after = definePattern({ steps: [first, second, { absent: x }] });
    // After differing step windows, an absent step at the end still gets the common window.
    const tail = definePattern({ steps: [first, second, { ...first, code: '3' }, { absent: x }], stepWindows: [10, 60], windowDays: 90 });
    assert.deepEqual([tail.definition.windowDays, tail.definition.absent[0].within], [60, 90]);
    assert.equal('within' in after.definition.absent[0], false);
    const without = await newBatch('without');
    const group = (name, size, records) => Array.from({ length: size }, (_, i) => [
      ...records.map(([code, date]) => rec(`${name}${i}`, code, date)), seen(`${name}${i}`, '2021-01-01'),
    ]).flat();
    await put(without, [
      ...group('clean', 10, [['1', '2020-01-01'], ['2', '2020-02-01']]),
      ...group('between', 6, [['1', '2020-01-01'], ['9', '2020-01-10'], ['2', '2020-02-01']]),
      ...group('onlya', 6, [['1', '2020-01-01']]),
      ...group('later', 7, [['1', '2020-01-01'], ['2', '2020-02-01'], ['9', '2020-03-01']]),
    ]);
    const runOn = async (made) => {
      const pattern = await newPattern('ann');
      await db.query('INSERT INTO pattern_version (pattern_id, version, definition, hash) VALUES ($1, 2, $2, $3)',
        [pattern, made.definition, made.hash]);
      const id = await addJob(db, 'ann', 'pattern-evidence', { pattern, version: 2, batch: without, patients: 29 });
      await runOne(db);
      return (await getJob(db, id, 'ann')).result;
    };
    for (const [made, completed, excluded] of [[none, 17, 6], [after, 16, 7]]) {
      const found = await runOn(made);
      assert.deepEqual([found.counts['B after A'], found.counts['excluded element recorded'], found.counts['no B recorded']],
        [completed, excluded, 6]);
      assert.deepEqual([found.patientsWithA, found.funnel], [29, [29, completed]]);
    }

  } finally {
    await db.query(`DROP SCHEMA IF EXISTS ${schema} CASCADE`);
    await db.end();
  }
});

test('funnel: no count under 5, and no drop under 5 to work out by subtraction (ND-2)', () => {
  assert.deepEqual(funnelOf([4, 3, 2], { 'B after A': '<5' }), ['<5', '<5', '<5']);
  assert.deepEqual(funnelOf([20, 18, 6], { 'B after A': 6 }), [20, null, 6]); // 2 stopped after step 1
  assert.deepEqual(funnelOf([20, 9, 7], { 'B after A': 7 }), [20, null, 7]); // 2 stopped after step 2
  assert.deepEqual(funnelOf([30, 22, 19, 9], { 'B after A': 9 }), [30, 22, null, 9]);
  assert.deepEqual(funnelOf([20, 12, 3], { 'B after A': '<5' }), [20, 12, '<5']);
});

test('gaps: median and middle half; nothing for a gap under 5 patients (ND-2)', () => {
  assert.deepEqual(gapsOf([{ 1: 2, 10: 2, 90: 1 }, { 5: 4 }, {}]), [{ q1: 1, median: 10, q3: 10 }, null, null]);
});
