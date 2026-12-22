const { test } = require('node:test');
const assert = require('node:assert/strict');
const { once } = require('node:events');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const pg = require('pg');
const { loadMigrations, migrate } = require('../../../db/migrate.js');
const { createApp } = require('../src/app.js');
const { runOne } = require('../src/runner.js');
const { definePattern } = require('../../../packages/core/patterns/definition.js');
const { evidenceOf } = require('../../../packages/core/patterns/evidence.js');
const { generateCohort } = require('../../../packages/core/patterns/cohort.js');

const url = process.env.TEST_DATABASE_URL;
const skip = !url && !process.env.CI ? 'set TEST_DATABASE_URL to a throwaway database' : false;

test('patterns: versioned, never edited, sign-in needed', { skip }, async () => {
  assert.ok(url, 'TEST_DATABASE_URL is not set');
  const db = new pg.Client({ connectionString: url });
  await db.connect();
  const schema = `pattern_test_${process.pid}_${Date.now()}`;
  const account = { username: 'tester', password: 'long-test-password' };
  const server = createApp({ db, ...account }).listen(0, '127.0.0.1');
  await once(server, 'listening');
  try {
    await db.query(`CREATE SCHEMA ${schema}`);
    await db.query(`SET search_path TO ${schema}`);
    await migrate(db, await loadMigrations(pathToFileURL(path.join(__dirname, '../../../db/migrations/'))));
    let cookie = '';
    const call = (route, body) => fetch(`http://127.0.0.1:${server.address().port}${route}`, {
      method: body ? 'POST' : 'GET', headers: { 'content-type': 'application/json', cookie }, body: body && JSON.stringify(body),
    });
    const definition = { a: { system: 's', code: '1' }, b: { system: 's', code: '2' } };
    assert.equal((await call('/api/patterns')).status, 401);
    cookie = (await call('/api/sign-in', account)).headers.get('set-cookie').split(';')[0];
    assert.equal((await call('/api/patterns', { name: 'x', definition: {} })).status, 400);
    const labStep = { steps: [{ system: 's', code: 'a' }, { system: 's', code: 'n', is: 'high' }] }; // not one of the four conditions
    assert.equal((await call('/api/patterns', { name: 'x', definition: labStep })).status, 400);
    const { id } = await (await call('/api/patterns', { name: 'demo', definition })).json();
    const versions = `/api/patterns/${id}/versions`;
    assert.equal((await call(versions, { definition })).status, 409);
    assert.equal((await (await call(versions, { definition: { ...definition, windowDays: 30 } })).json()).version, 2);
    assert.equal((await call('/api/patterns/999/versions', { definition })).status, 404);
    const { patterns } = await (await call('/api/patterns')).json();
    assert.deepEqual(patterns.map((p) => [p.version, p.definition.windowDays]), [[1, 90], [2, 30]]);
    // A copy starts at version 1 with the latest definition; the original is untouched (row P14.8).
    const copy = await (await call(`/api/patterns/${id}/duplicate`, {})).json();
    assert.deepEqual([copy.version, copy.hash], [1, patterns[1].hash]);
    const both = (await (await call('/api/patterns')).json()).patterns;
    assert.deepEqual(both.map((p) => p.name), ['demo', 'demo', 'demo (copy)']);
    assert.equal((await call('/api/patterns/999/duplicate', {})).status, 404);
    await call(`/api/patterns/${copy.id}/delete`, {});
    // A draft can only say it was found in the person's own complete batch (ND-35).
    const { rows: [{ id: found }] } = await db.query(
      `INSERT INTO batch (name, suffix, owner, data_kind, state, resource_count)
       VALUES ('f', 'f', 'tester', 'synthetic', 'complete', 1) RETURNING id`);
    assert.equal((await call('/api/patterns', { name: 'x', definition, foundIn: 999 })).status, 404);
    assert.equal((await call('/api/patterns', { name: 'found', definition, foundIn: found })).status, 201);
    assert.deepEqual((await db.query('SELECT found_in_batch AS f FROM pattern WHERE deleted_at IS NULL ORDER BY id')).rows.map((r) => r.f), [null, found]);
    // A chain saves; rename and delete work, and delete keeps the stored versions.
    const steps = ['1', '2', '3'].map((code) => ({ system: 's', code }));
    assert.equal((await call(versions, { definition: { steps } })).status, 201);
    assert.equal((await call(`/api/patterns/${id}/name`, { name: 'renamed' })).status, 200);
    assert.equal((await call(`/api/patterns/${id}/delete`, {})).status, 200);
    assert.ok((await (await call('/api/patterns')).json()).patterns.every((p) => p.id !== id));
    assert.equal((await call(versions, { definition })).status, 404);
    // It is listed as deleted and comes back once, with its versions (row P14.9).
    const gone = (await (await call('/api/patterns-deleted')).json()).patterns.find((p) => p.id === id);
    assert.deepEqual([gone.name, gone.versions], ['renamed', 3]);
    assert.equal((await call(`/api/patterns/${id}/restore`, {})).status, 200);
    assert.equal((await call(`/api/patterns/${id}/restore`, {})).status, 404);
    assert.equal((await (await call('/api/patterns')).json()).patterns.filter((p) => p.id === id).length, 3);
    await call(`/api/patterns/${id}/delete`, {});
    assert.equal((await db.query('SELECT count(*)::int AS n FROM pattern_version WHERE pattern_id = $1', [id])).rows[0].n, 3);
    await assert.rejects(db.query('UPDATE pattern_version SET hash = hash'), /append only/);
    await assert.rejects(db.query('DELETE FROM pattern_version'), /append only/);
  } finally {
    server.close();
    await db.query(`DROP SCHEMA IF EXISTS ${schema} CASCADE`);
    await db.end();
  }
});

test('evidence runs: start, follow, list and read; owner only; never replaced (ND-11, ND-18)', { skip }, async () => {
  assert.ok(url, 'TEST_DATABASE_URL is not set');
  const db = new pg.Client({ connectionString: url });
  await db.connect();
  const schema = `evidence_routes_${process.pid}_${Date.now()}`;
  const account = { username: 'tester', password: 'long-test-password' };
  const server = createApp({ db, ...account }).listen(0, '127.0.0.1');
  await once(server, 'listening');
  try {
    await db.query(`CREATE SCHEMA ${schema}`);
    await db.query(`SET search_path TO ${schema}`);
    await migrate(db, await loadMigrations(pathToFileURL(path.join(__dirname, '../../../db/migrations/'))));
    let cookie = '';
    const call = (route, body, method = body ? 'POST' : 'GET') => fetch(`http://127.0.0.1:${server.address().port}${route}`, {
      method, headers: { 'content-type': 'application/json', cookie }, body: body && JSON.stringify(body),
    });
    const definition = { a: { system: 's', code: '1' }, b: { system: 's', code: '2' } };
    assert.equal((await call('/api/patterns/1/runs')).status, 401);
    assert.equal((await call('/api/patterns/1/versions/1/runs', { batch: 1 })).status, 401);
    cookie = (await call('/api/sign-in', account)).headers.get('set-cookie').split(';')[0];

    const batchOf = async (owner, state) => (await db.query(
      `INSERT INTO batch (name, suffix, owner, data_kind, state, resource_count) VALUES ($1, $1, $2, 'synthetic', $3, 1) RETURNING id`,
      [`b_${owner}_${state}`, owner, state])).rows[0].id;
    const mine = await batchOf('tester', 'complete');
    const cohort = generateCohort({ scenario: 'planted', patients: 120, seed: 4 });
    await db.query(
      `INSERT INTO element_record (batch_id, resource_type, resource_id, patient_id, system, code, time_kind, time_start)
       SELECT $1, x.resource_type, x.resource_id, x.patient_id, x.system, x.code, 'onset', x.time_start
       FROM jsonb_to_recordset($2::jsonb) AS x(resource_type text, resource_id text, patient_id text, system text, code text, time_start text)`,
      [mine, JSON.stringify(cohort.patients.flatMap((p) => [
        ...p.a.map((t) => ({ resource_type: 'Condition', resource_id: `${p.id}a`, patient_id: p.id, system: 's', code: '1', time_start: t })),
        ...p.b.map((t) => ({ resource_type: 'MedicationRequest', resource_id: `${p.id}b`, patient_id: p.id, system: 's', code: '2', time_start: t })),
        { resource_type: 'Encounter', resource_id: `${p.id}e`, patient_id: p.id, time_start: p.lastSeen },
      ]))]);

    const { id } = await (await call('/api/patterns', { name: 'demo', definition })).json();
    const second = (await (await call(`/api/patterns/${id}/versions`, { definition: { ...definition, windowDays: 30 } })).json()).version;
    const strangers = (await db.query("INSERT INTO pattern (owner, name) VALUES ('bob', 'theirs') RETURNING id")).rows[0].id;
    await db.query("INSERT INTO pattern_version (pattern_id, version, definition, hash) VALUES ($1, 1, '{}', 'h')", [strangers]);
    const start = (pattern, version, batch) => call(`/api/patterns/${pattern}/versions/${version}/runs`, { batch });

    // Nothing starts for a pattern, version or batch that is not the person's, or a batch that is not complete.
    const refused = [
      [await start(999, 1, mine), 'No such pattern version'], [await start(id, 9, mine), 'No such pattern version'],
      [await start('x', 1, mine), 'No such pattern version'], [await start(strangers, 1, mine), 'No such pattern version'],
      [await start(id, 1, await batchOf('bob', 'complete')), 'No such batch'], [await start(id, 1, await batchOf('tester', 'pending')), 'No such batch'],
      [await start(id, 1, 999), 'No such batch'], [await start(id, 1, undefined), 'No such batch'],
    ];
    for (const [response, error] of refused) assert.deepEqual([response.status, (await response.json()).error], [404, error]);
    assert.equal((await db.query('SELECT count(*)::int AS n FROM job')).rows[0].n, 0);

    const first = await start(id, 1, mine);
    assert.equal(first.status, 202);
    const { job } = await first.json();
    await runOne(db);
    const done = await (await call(`/api/jobs/${job}`)).json();
    assert.deepEqual([done.state, done.progress, done.total], ['done', 3, 3]);
    await runOne(db, {}); // nothing left queued
    const { runs } = await (await call(`/api/patterns/${id}/runs`)).json();
    assert.equal(runs.length, 1);
    const { hash } = definePattern(definition);
    assert.deepEqual(runs[0].result, { pattern: { id, version: 1, hash }, batch: mine, definition: definePattern(definition).definition,
      ...evidenceOf(cohort.patients, definePattern(definition).definition), job,
      funnel: [runs[0].result.patientsWithA, runs[0].result.counts['B after A']], gaps: runs[0].result.gaps });
    assert.deepEqual([runs[0].version, runs[0].batch, runs[0].batchName, runs[0].discovery], [1, mine, 'b_tester_complete', false]);

    // A second run of another version is added next to the first, never in place of it.
    const { job: again } = await (await start(id, second, mine)).json();
    await runOne(db);
    const both = (await (await call(`/api/patterns/${id}/runs`)).json()).runs;
    assert.deepEqual(both.map((r) => r.version), [second, 1]);
    assert.equal(both[0].result.definition.windowDays, 30);
    assert.equal(both[0].result.job, again);

    const one = await (await call(`/api/patterns/${id}/runs/${runs[0].id}`)).json();
    assert.deepEqual(one, runs[0]);
    for (const route of [`/api/patterns/${id}/runs/999`, `/api/patterns/${id}/runs/x`, `/api/patterns/${strangers}/runs/${runs[0].id}`]) {
      assert.equal((await call(route)).status, 404);
    }
    // Someone else's runs are not shown even if they exist.
    await db.query("INSERT INTO evidence_run (owner, pattern_id, version, batch_id, result) VALUES ('bob', $1, 1, $2, '{}')", [strangers, mine]);
    assert.deepEqual((await (await call(`/api/patterns/${strangers}/runs`)).json()).runs, []);

    const { rows } = await db.query("SELECT count(*)::int AS n FROM vrp_audit_log WHERE detail->>'pattern' = $1", [id]);
    assert.ok(rows[0].n >= 5);
  } finally {
    server.close();
    await db.query(`DROP SCHEMA IF EXISTS ${schema} CASCADE`);
    await db.end();
  }
});
