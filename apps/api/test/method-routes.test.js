const { test } = require('node:test');
const assert = require('node:assert/strict');
const { once } = require('node:events');
const process = require('node:process');
const { pathToFileURL } = require('node:url');
const pg = require('pg');
const { loadMigrations, migrate } = require('../../../db/migrate.js');
const { plantedBundle } = require('../../../packages/core/fixture/planted.js');
const { createApp } = require('../src/app.js');
const { runOne } = require('../src/runner.js');

const url = process.env.TEST_DATABASE_URL;
const skip = !url && !process.env.CI ? 'set TEST_DATABASE_URL to a throwaway database' : false;

test('methods run as owner-only jobs on the planted cohort and are saved', { skip }, async () => {
  assert.ok(url, 'TEST_DATABASE_URL is not set');
  const db = new pg.Client({ connectionString: url });
  await db.connect();
  const schema = `method_routes_test_${process.pid}_${Date.now()}`;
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
    const { batch } = await (await call('/api/batches', { dataKind: 'synthetic', batchName: 'planted', bundle: plantedBundle(300) })).json();
    await runOne(db);

    const path = `/api/batches/${batch}/methods/coverage`;
    assert.equal((await call(path, { timeKind: 'guess' })).status, 400);
    assert.equal((await call(`/api/batches/${batch}/methods/nothing`, {})).status, 404);
    assert.equal((await call('/api/batches/999/methods/coverage', {})).status, 404);
    const { job } = await (await call(path, {})).json();
    await runOne(db);
    const { result } = await (await call(`/api/jobs/${job}`)).json();
    assert.equal(result.used + result.leftOut, result.patients);
    const { runs } = await (await call(`${path}/runs`)).json();
    assert.equal(runs.length, 1);
    assert.deepEqual(runs[0].result, result);

    const orders = `/api/batches/${batch}/methods/sequences`;
    assert.equal((await call(orders, { least: 2 })).status, 400);
    const asked = await (await call(orders, { least: 10, maxLength: 2 })).json();
    await runOne(db);
    const found = (await (await call(`/api/jobs/${asked.job}`)).json()).result;
    assert.ok(found.rows.some((r) => r.steps.map((s) => s.name).join() === 'Planted A,Planted B'));
    assert.ok(found.rows.every((r) => r.patients >= 10));
    assert.ok(!JSON.stringify(found).includes('PLANT-'));

    const ruled = await (await call(`/api/batches/${batch}/methods/rules`, { least: 10 })).json();
    await runOne(db);
    const linked = (await (await call(`/api/jobs/${ruled.job}`)).json()).result.rules;
    assert.ok(linked.some((r) => r.then.name === 'Planted B' && r.when.some((w) => w.name === 'Planted A')));

    const grouped = `/api/batches/${batch}/methods/groups`;
    assert.equal((await call(grouped, { way: 'guess' })).status, 400);
    const profiled = await (await call(grouped, { way: 'clusters', groups: 3 })).json();
    await runOne(db);
    const profiles = (await (await call(`/api/jobs/${profiled.job}`)).json()).result;
    assert.ok(profiles.groups.length && profiles.groups.every((g) => g.patients >= 5 && g.shares.length === profiles.codes.length));

    const mapped = await (await call(`/api/batches/${batch}/methods/pathways`, { least: 10 })).json();
    await runOne(db);
    const paths = (await (await call(`/api/jobs/${mapped.job}`)).json()).result;
    assert.ok(paths.links.length && paths.links.every((l) => l.patients >= 10 && l.from.name && l.to.name));

    const guess = `/api/batches/${batch}/methods/prediction`;
    assert.equal((await call(guess, {})).status, 400);
    const predicted = await (await call(guess, { target: 'urn:viberounds:planted|B' })).json();
    await runOne(db);
    const report = (await (await call(`/api/jobs/${predicted.job}`)).json()).result;
    assert.ok(report.refused || report.logistic.auc >= 0);
    assert.ok(!JSON.stringify(report).includes('PLANT-0'));

    const curves = `/api/batches/${batch}/methods/survival-compare`;
    const [a, b, c] = ['A', 'B', 'C'].map((code) => `urn:viberounds:planted|${code}`);
    assert.equal((await call(curves, { from: a, to: a, group: c })).status, 400);
    const two = await (await call(curves, { from: a, to: b, group: c })).json();
    await runOne(db);
    const compared = (await (await call(`/api/jobs/${two.job}`)).json()).result;
    assert.deepEqual(compared.names, ['Planted A', 'Planted B', 'Planted C']);
    assert.equal(compared.groups.length, 2);

    const model = `/api/batches/${batch}/methods/cox`;
    assert.equal((await call(model, { from: a, to: b, covariates: [] })).status, 400);
    const fitted = await (await call(model, { from: a, to: b, covariates: [c] })).json();
    await runOne(db);
    const fit = (await (await call(`/api/jobs/${fitted.job}`)).json()).result;
    assert.ok(fit.refused || (fit.terms[0].low < fit.terms[0].ratio && fit.terms[0].ratio < fit.terms[0].high));
  } finally {
    server.close();
    await db.query(`DROP SCHEMA ${schema} CASCADE`);
    await db.end();
  }
});
