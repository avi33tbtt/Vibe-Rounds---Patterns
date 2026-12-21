// npm run terminology <file.json>: a list of { system, code, display }.
const { readFile } = require('node:fs/promises');
const pg = require('pg');
const { loadConcepts } = require('./terminology.js');

function parseConcepts(text) {
  const list = JSON.parse(text);
  if (!Array.isArray(list) || !list.length) throw new Error('The file must hold a non-empty list');
  const keys = new Set();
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

async function main(file) {
  require('dotenv/config');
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

if (require.main === module) {
  main(process.argv[2]).catch((error) => {
    console.error(error.message);
    process.exitCode = 1;
  });
}

module.exports = { parseConcepts };
