const { pathToFileURL } = require('node:url');
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { loadMigrations, migrate } = require('./migrate.js');

const m = (name, sql = name) => ({ name, sql, checksum: `sum:${sql}` });

// Records what the runner sends; `applied` stands for the schema_migrations table.
function fakeDb(applied = [], failOn = '') {
  const log = [];
  const db = {
    async query(text) {
      log.push(text);
      if (text === failOn) throw new Error('boom');
      return { rows: text.startsWith('SELECT name') ? applied : [] };
    },
  };
  return { db, log };
}

test('applies only pending migrations, in order, each in a transaction', async () => {
  const { db, log } = fakeDb([m('0001_a.sql')]);
  const done = await migrate(db, [m('0001_a.sql'), m('0002_b.sql'), m('0003_c.sql')]);
  assert.deepEqual(done, ['0002_b.sql', '0003_c.sql']);
  assert.equal(log.filter((q) => q === 'BEGIN').length, 2);
  assert.equal(log.filter((q) => q === 'COMMIT').length, 2);
  assert.match(log.at(-1), /advisory_unlock/);
});

test('a failing migration is rolled back, later ones do not run, lock is released', async () => {
  const { db, log } = fakeDb([], '0001_a.sql');
  await assert.rejects(migrate(db, [m('0001_a.sql'), m('0002_b.sql')]), /0001_a\.sql failed: boom/);
  assert.ok(log.includes('ROLLBACK'));
  assert.ok(!log.includes('COMMIT') && !log.includes('0002_b.sql'));
  assert.match(log.at(-1), /advisory_unlock/);
});

test('refuses edited, missing or late-numbered migrations', async () => {
  const applied = [m('0002_b.sql')];
  await assert.rejects(migrate(fakeDb(applied).db, [m('0002_b.sql', 'changed')]), /was edited/);
  await assert.rejects(migrate(fakeDb(applied).db, []), /missing/);
  await assert.rejects(migrate(fakeDb(applied).db, [m('0001_a.sql'), m('0002_b.sql')]), /numbered before/);
});

test('the real migration files load and leave transactions to the runner', async () => {
  const files = await loadMigrations(pathToFileURL(`${__dirname}/`.concat('./migrations/')));
  assert.ok(files.length > 0);
  // BEGIN inside a $$ function body is not a transaction statement.
  for (const f of files) assert.doesNotMatch(f.sql.replace(/\$\$[\s\S]*?\$\$/g, ''), /^\s*(BEGIN|COMMIT|ROLLBACK)\b/im, f.name);
});
