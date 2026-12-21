import { createHash } from 'node:crypto';
import { readdir, readFile } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';
import pg from 'pg';

export type Migration = { name: string; sql: string; checksum: string };
export type Db = { query: (text: string, values?: unknown[]) => Promise<{ rows: any[] }> };

const NAME = /^\d{4}_[a-z0-9_]+\.sql$/;
const LOCK_KEY = 7215001; // any fixed number; stops two runs at once

export async function loadMigrations(dir: URL): Promise<Migration[]> {
  const names = (await readdir(dir)).filter((n) => n.endsWith('.sql')).sort();
  const numbers = new Set<string>();
  return Promise.all(names.map((name) => {
    if (!NAME.test(name)) throw new Error(`Bad migration name: ${name} (expected 0001_name.sql)`);
    if (numbers.has(name.slice(0, 4))) throw new Error(`Two migrations share the number ${name.slice(0, 4)}`);
    numbers.add(name.slice(0, 4));
    return readFile(new URL(name, dir), 'utf8').then((text) => {
      const sql = text.replace(/\r\n/g, '\n'); // same checksum on Windows checkouts
      return { name, sql, checksum: createHash('sha256').update(sql).digest('hex') };
    });
  }));
}

// db must be one connection (not a pool), so the lock and the transactions stay together.
// A migration file must not contain BEGIN, COMMIT or ROLLBACK.
export async function migrate(db: Db, migrations: Migration[]): Promise<string[]> {
  await db.query('SELECT pg_advisory_lock($1)', [LOCK_KEY]);
  try {
    await db.query(`CREATE TABLE IF NOT EXISTS schema_migrations (
      name text PRIMARY KEY, checksum text NOT NULL, applied_at timestamptz NOT NULL DEFAULT now())`);
    const { rows } = await db.query('SELECT name, checksum FROM schema_migrations');
    const applied = new Map<string, string>(rows.map((r) => [r.name, r.checksum]));
    const known = new Map(migrations.map((m) => [m.name, m]));
    for (const [name, checksum] of applied) {
      const file = known.get(name);
      if (!file) throw new Error(`Applied migration is missing from the folder: ${name}`);
      if (file.checksum !== checksum) throw new Error(`Applied migration was edited: ${name}. Add a new migration instead.`);
    }
    const last = [...applied.keys()].sort().at(-1) ?? '';
    const pending = migrations.filter((m) => !applied.has(m.name));
    const late = pending.find((m) => m.name < last);
    if (late) throw new Error(`Migration ${late.name} is numbered before one already applied (${last})`);
    for (const m of pending) {
      await db.query('BEGIN');
      try {
        await db.query(m.sql);
        await db.query('INSERT INTO schema_migrations (name, checksum) VALUES ($1, $2)', [m.name, m.checksum]);
        await db.query('COMMIT');
      } catch (error) {
        await db.query('ROLLBACK');
        throw new Error(`Migration ${m.name} failed: ${(error as Error).message}`, { cause: error });
      }
    }
    return pending.map((m) => m.name);
  } finally {
    await db.query('SELECT pg_advisory_unlock($1)', [LOCK_KEY]);
  }
}

async function main() {
  await import('dotenv/config');
  if (!process.env.DATABASE_URL) throw new Error('Set DATABASE_URL (see .env.example)');
  const client = new pg.Client({ connectionString: process.env.DATABASE_URL });
  await client.connect();
  try {
    const done = await migrate(client, await loadMigrations(new URL('./migrations/', import.meta.url)));
    console.log(done.length ? `Applied: ${done.join(', ')}` : 'Nothing to apply');
  } finally {
    await client.end();
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main().catch((error) => {
    console.error(error.message);
    process.exitCode = 1;
  });
}
