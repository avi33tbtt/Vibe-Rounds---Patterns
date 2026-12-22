// Exit check of plan section 16 (row P12.19): the element table, the population views and the pattern views give
// the same number of patients for the same thing (ND-15). Invented records, not clinical content.
const { pathToFileURL } = require('node:url');
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { once } = require('node:events');
const path = require('node:path');
const pg = require('pg');
const { loadMigrations, migrate } = require('../../../db/migrate.js');
const { createApp } = require('../src/app.js');
const { upload } = require('./upload.js');
const { addJob, getJob } = require('../src/jobs.js');
const { runOne } = require('../src/runner.js');

const x = { system: 'http://snomed.info/sct', code: '59621000' };
const y = { system: 'http://snomed.info/sct', code: '271737000' };

// 60 patients, so two chunks. The first 40 have x, the first 20 of those have y a month later. 30 of each sex.
function bundle() {
  const resources = Array.from({ length: 60 }, (_, i) => {
    const id = `P${String(i).padStart(2, '0')}`;
    const condition = (name, { system, code }, date) => ({ resourceType: 'Condition', id: `${name}-${id}`,
      subject: { reference: `Patient/${id}` }, code: { coding: [{ system, code }] }, onsetDateTime: date });
    return [
      { resourceType: 'Patient', id, gender: i % 2 ? 'male' : 'female', birthDate: '1950-01-01' },
      ...(i < 40 ? [condition('x', x, '2020-01-01')] : [condition('z', { system: x.system, code: '1' }, '2021-06-01')]),
      ...(i < 20 ? [condition('y', y, '2020-02-01')] : []),
    ];
  }).flat();
  return { bundle: { resourceType: 'Bundle', type: 'collection', entry: resources.map((resource) => ({ resource })) },
    count: resources.length };
}

const url = process.env.TEST_DATABASE_URL;
const skip = !url && !process.env.CI ? 'set TEST_DATABASE_URL to a throwaway database' : false;

test('analytics exit: patterns and population counts agree', { skip }, async () => {
  assert.ok(url, 'TEST_DATABASE_URL is not set');
  const db = new pg.Client({ connectionString: url });
  await db.connect();
  const schema = `analytics_exit_test_${process.pid}_${Date.now()}`;
  const account = { username: 'tester', password: 'long-test-password' };
  const server = createApp({ db, ...account }).listen(0, '127.0.0.1');
  await once(server, 'listening');
  try {
    await db.query(`CREATE SCHEMA ${schema}`);
    await db.query(`SET search_path TO ${schema}`);
    await migrate(db, await loadMigrations(pathToFileURL(path.join(__dirname, '../../../db/migrations/'))));
    const made = bundle();
    const batch = await upload(db, 'tester', 'synthetic', 'exit', made.count, made.bundle);
    await addJob(db, 'tester', 'import', { batch, parts: 1, count: made.count });
    await runOne(db);
    const base = `http://127.0.0.1:${server.address().port}`;
    const signIn = await fetch(`${base}/api/sign-in`, {
      method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(account),
    });
    const cookie = signIn.headers.get('set-cookie').split(';')[0];
    const post = async (route, body = {}) => (await fetch(`${base}${route}`, {
      method: 'POST', headers: { cookie, 'content-type': 'application/json' }, body: JSON.stringify(body),
    })).json();
    const result = async (route, body) => {
      const answer = await post(route, body);
      const { job } = answer;
      assert.ok(job, `${route}: ${JSON.stringify(answer)}`);
      await runOne(db);
      return (await getJob(db, job, 'tester')).result;
    };
    const population = `/api/batches/${batch}/population`;

    const table = await (await fetch(`${base}/api/batches/${batch}/elements`, { headers: { cookie } })).json();
    const inTable = ({ code }) => table.elements.find((e) => e.code === code).patients;
    const overview = await result(`${population}/overview`);
    const groups = await result(`${population}/groups`);
    const inGroups = ({ code }) => groups.rows.find((r) => r.code === code);
    const detail = await result(`${population}/element`, x);

    const definition = { a: x, b: y };
    const { id } = await post('/api/patterns', { name: 'exit', definition });
    const run = await result(`/api/patterns/${id}/versions/1/runs`, { batch });
    const bySex = await result('/api/pattern-groups', { definition, batch, by: 'sex' });

    // Patients with x: element table, heatmaps, element detail and step 1 of the pattern.
    assert.deepEqual([inTable(x), inGroups(x).patients, detail.patients, run.patientsWithA, run.funnel[0]],
      [40, 40, 40, 40, 40]);
    // Those who went on to y: the pattern, the element table and what goes with x.
    assert.deepEqual([run.funnel[1], run.counts['B after A'], inTable(y), inGroups(y).patients,
      detail.goesWith.find((e) => e.code === y.code).patients], [20, 20, 20, 20, 20]);
    // By sex, the pattern groups add up to the heatmap cells and the element detail.
    for (const sex of ['female', 'male']) {
      const chain = bySex.groups.find((g) => g.name === sex);
      assert.deepEqual([chain.patients, chain.completed], [20, 10]);
      assert.equal(inGroups(x).sex.find((g) => g.name === sex).patients, 20);
      assert.equal(detail.sex.find((g) => g.name === sex).patients, 20);
      assert.equal(overview.sex.find((g) => g.name === sex).patients, 30);
    }
    assert.equal(overview.patients, 60);
  } finally {
    server.close();
    await db.query(`DROP SCHEMA IF EXISTS ${schema} CASCADE`);
    await db.end();
  }
});
