const { pathToFileURL } = require('node:url');
const { test } = require('node:test');
const assert = require('node:assert/strict');
const express = require('express');
const pg = require('pg');
const { loadMigrations, migrate } = require('../../../db/migrate.js');
const { viewRouter } = require('../src/view-routes.js');

const url = process.env.TEST_DATABASE_URL;
const skip = !url && !process.env.CI ? 'set TEST_DATABASE_URL to a throwaway database' : false;

test('count patients: the owner opens the patients behind a shown count, never behind a hidden one', { skip }, async () => {
  const db = new pg.Client({ connectionString: url });
  await db.connect();
  const schema = `countpatients_${process.pid}_${Date.now()}`;
  let server;
  try {
    await db.query(`CREATE SCHEMA ${schema}`);
    await db.query(`SET search_path TO ${schema}`);
    await migrate(db, await loadMigrations(pathToFileURL(`${__dirname}/`.concat('../../../db/migrations/'))));
    const { rows: [{ id: batch }] } = await db.query(
      `INSERT INTO batch (name, suffix, owner, data_kind, resource_count, state)
       VALUES ('c', 'c', 'ann', 'synthetic', 1, 'complete') RETURNING id`);
    const ids = Array.from({ length: 30 }, (_, i) => `p${String(i).padStart(2, '0')}`);
    // a: 20 patients. b: 10 of them. rare: 3. most: all of a but 2.
    for (const [code, some] of [['a', ids.slice(0, 20)], ['b', ids.slice(10, 20)], ['rare', ids.slice(0, 3)], ['most', ids.slice(2, 20)]]) {
      await db.query(
        `INSERT INTO element_record (batch_id, resource_type, resource_id, patient_id, system, code, time_kind, time_start)
         SELECT $1, 'Condition', $2 || id, id, 's', $2, 'onset', '2020-01-01' FROM unnest($3::text[]) AS id`, [batch, code, some]);
    }
    let user = 'ann';
    let seen;
    const app = express();
    app.use((_req, res, next) => { res.locals.user = user; res.on('finish', () => { seen = res.locals.auditDetail; }); next(); });
    app.use(viewRouter(db));
    server = app.listen(0);
    const ask = async (body) => {
      const res = await fetch(`http://localhost:${server.address().port}/api/batches/${batch}/count-patients`,
        { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });
      return [res.status, await res.json()];
    };
    const el = (code) => ({ system: 's', code });

    const [status, all] = await ask({ element: el('a') });
    assert.deepEqual([status, all.total, all.patients.slice(0, 2)], [200, 20, ['p00', 'p01']]);
    assert.doesNotMatch(JSON.stringify(seen), /p0/);
    assert.equal(seen.total, 20);
    assert.deepEqual((await ask({ element: el('a'), with: el('b'), offset: 8 }))[1].patients, ['p18', 'p19']);
    assert.equal((await ask({ element: el('rare') }))[0], 409);
    assert.equal((await ask({ element: el('a'), with: el('most') }))[0], 409); // 18 of 20 would give 2 away
    assert.equal((await ask({ element: el('a'), filter: { by: 'year', value: '1999' } }))[0], 409);
    assert.equal((await ask({ element: el('a'), filter: { by: 'element', ...el('b') } }))[1].total, 10);
    assert.equal((await ask({ element: 'a' }))[0], 400);
    user = 'ben';
    assert.equal((await ask({ element: el('a') }))[0], 404);
  } finally {
    server?.close();
    await db.query(`DROP SCHEMA IF EXISTS ${schema} CASCADE`);
    await db.end();
  }
});
