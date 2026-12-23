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

test('patient graph: a planted reason link shows, an unlinked treatment shows none', { skip }, async () => {
  const db = new pg.Client({ connectionString: url });
  await db.connect();
  const schema = `context_graph_test_${process.pid}_${Date.now()}`;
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
    const subject = { reference: 'Patient/p' };
    const of = (code) => ({ coding: [{ system: 's', code, display: `Name ${code}` }] });
    const encounter = { reference: 'Encounter/e' };
    const drug = (id, more) => ({ resourceType: 'MedicationRequest', id, subject, medicationCodeableConcept: of(id),
      authoredOn: '2020-02-01', ...more });
    const entry = [
      { resourceType: 'Patient', id: 'p' },
      { resourceType: 'Encounter', id: 'e', subject },
      { resourceType: 'Condition', id: 'c', subject, code: of('C'), onsetDateTime: '2020-01-01', encounter },
      drug('linked', { reasonReference: [{ reference: 'Condition/c' }] }),
      drug('coded', { reasonCode: [of('C')] }),
      drug('unlinked'),
      drug('elsewhere', { reasonCode: [of('NEVER')] }),
      { resourceType: 'Observation', id: 'lab', subject, code: of('L'), effectiveDateTime: '2020-01-01', encounter,
        valueQuantity: { value: 1, unit: 'mg' } },
    ].map((resource) => ({ resource }));
    const { batch } = await (await call('/api/batches',
      { dataKind: 'synthetic', batchName: 'graph', bundle: { resourceType: 'Bundle', entry } })).json();
    await runOne(db);
    const graph = await (await call(`/api/batches/${batch}/patients/p/graph`)).json();
    const stated = graph.edges.filter((e) => e.source === 'recorded in the source file')
      .map((e) => `${e.from} ${e.type} ${e.to}`).sort();
    assert.deepEqual(stated, ['s|C same encounter s|L', 's|coded reason s|C', 's|linked reason s|C']);
    assert.equal(graph.reasonsNotShown, 1);
  } finally {
    server.close();
    await db.query(`DROP SCHEMA IF EXISTS ${schema} CASCADE`);
    await db.end();
  }
});
