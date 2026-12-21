// npm run terminology <file.json>: a list of { system, code, display }.
import { readFile } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';
import pg from 'pg';
import { loadConcepts, type Concept } from './terminology.ts';

export function parseConcepts(text: string): Concept[] {
  const list: unknown = JSON.parse(text);
  if (!Array.isArray(list) || !list.length) throw new Error('The file must hold a non-empty list');
  const keys = new Set<string>();
  return list.map((row, i) => {
    const { system, code, display } = row ?? {};
    if (![system, code, display].every((v) => typeof v === 'string' && v.trim())) {
      throw new Error(`Row ${i + 1}: system, code and display must be non-empty text`);
    }
    const key = JSON.stringify([system, code]);
    if (keys.has(key)) throw new Error(`Row ${i + 1}: repeats an earlier system and code`);
    keys.add(key);
    return { system, code, display };
  });
}

async function main(file?: string) {
  await import('dotenv/config');
  if (!file) throw new Error('Use: npm run terminology <file.json>');
  if (!process.env.DATABASE_URL) throw new Error('Set DATABASE_URL (see .env.example)');
  const concepts = parseConcepts(await readFile(file, 'utf8'));
  const client = new pg.Client({ connectionString: process.env.DATABASE_URL });
  await client.connect();
  try {
    await loadConcepts(client, concepts);
    console.log(`Loaded ${concepts.length} codes`);
  } finally {
    await client.end();
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main(process.argv[2]).catch((error) => {
    console.error(error.message);
    process.exitCode = 1;
  });
}
