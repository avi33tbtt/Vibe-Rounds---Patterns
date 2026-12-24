// Test helper: the synthetic fixture in a throwaway schema, with a batch of the signed-in account and one of
// another account. Gives fn the client, both batch ids and a signed-in request.
const assert = require('node:assert/strict');
const { once } = require('node:events');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const pg = require('pg');
const { loadMigrations, migrate } = require('../../../db/migrate.js');
const { buildFixture } = require('../../../packages/core/fixture/syn001.js');
const { createApp } = require('../src/app.js');
const { addJob } = require('../src/jobs.js');
const { runOne } = require('../src/runner.js');
const { upload } = require('./upload.js');

const url = process.env.TEST_DATABASE_URL;
const skip = !url && !process.env.CI ? 'set TEST_DATABASE_URL to a throwaway database' : false;

async function withFixture(name, fn) {
  assert.ok(url, 'TEST_DATABASE_URL is not set');
  const db = new pg.Client({ connectionString: url });
  await db.connect();
  const schema = `${name}_${process.pid}_${Date.now()}`;
  const account = { username: 'tester', password: 'long-test-password' };
  const server = createApp({ db, ...account }).listen(0, '127.0.0.1');
  await once(server, 'listening');
  try {
    await db.query(`CREATE SCHEMA ${schema}`);
    await db.query(`SET search_path TO ${schema}`);
    await migrate(db, await loadMigrations(pathToFileURL(path.join(__dirname, '../../../db/migrations/'))));
    const load = async (owner) => {
      const batch = await upload(db, owner, 'synthetic', `of ${owner}`, 246, buildFixture());
      await addJob(db, owner, 'import', { batch, parts: 1, count: 246 });
      await runOne(db);
      return batch;
    };
    const batch = await load('tester');
    const other = await load('someone');
    const base = `http://127.0.0.1:${server.address().port}`;
    const signIn = await fetch(`${base}/api/sign-in`, {
      method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(account),
    });
    const cookie = signIn.headers.get('set-cookie').split(';')[0];
    const request = (route, body, method) => fetch(base + route, {
      method: method ?? (body ? 'POST' : 'GET'),
      headers: { cookie, ...(body && { 'content-type': 'application/json' }) },
      body: body && JSON.stringify(body),
    });
    await fn({ db, batch, other, request });
  } finally {
    server.close();
    await db.query(`DROP SCHEMA IF EXISTS ${schema} CASCADE`);
    await db.end();
  }
}

module.exports = { withFixture, skip };
