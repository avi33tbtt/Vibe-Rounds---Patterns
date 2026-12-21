require('dotenv/config');
const pg = require('pg');
const { pathToFileURL } = require('node:url');
const { createApp } = require('./app.js');
const { MIN_PASSWORD } = require('./auth.js');
const { loadMigrations, migrate } = require('../../../db/migrate.js');
const { startRunner } = require('./runner.js');

const port = Number(process.env.PORT || 3057);
// One shared sign-in (ND-27), so listen on this machine only unless HOST says otherwise.
const host = process.env.HOST || '127.0.0.1';

if (!process.env.DATABASE_URL) throw new Error('Set DATABASE_URL (see .env.example)');
const db = new pg.Pool({ connectionString: process.env.DATABASE_URL });
db.on('error', (error) => console.error(error.message));

const { APP_USERNAME: username, APP_PASSWORD: password } = process.env;
if (!username || !password || password.length < MIN_PASSWORD) {
  console.warn(`Sign-in is locked: set APP_USERNAME and APP_PASSWORD (at least ${MIN_PASSWORD} characters)`);
}

// Creates any missing tables before serving. Applied migrations are skipped.
async function createTables() {
  const client = await db.connect(); // one connection, for the lock and the transactions
  try {
    const done = await migrate(client, await loadMigrations(pathToFileURL(`${__dirname}/../../../db/migrations/`)));
    if (done.length) console.log(`Applied: ${done.join(', ')}`);
  } finally {
    client.release();
  }
}

async function start() {
  await createTables();
  startRunner(db);

  createApp({ db, username, password, secureCookie: process.env.NODE_ENV !== 'development' }).listen(port, host, (error) => {
    if (error) throw error;
    console.log(`API on http://${host}:${port}`);
  });
}

start().catch((error) => {
  console.error(error.message);
  process.exit(1);
});
