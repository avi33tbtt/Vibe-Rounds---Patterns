import type { Db } from './sessions.ts';

export type Concept = { system: string; code: string; display: string };

// One statement, so a file with a bad row loads nothing. A later load replaces the name.
export async function loadConcepts(db: Db, concepts: Concept[]): Promise<void> {
  await db.query(
    `INSERT INTO concept (system, code, display)
     SELECT system, code, display FROM jsonb_to_recordset($1) AS c(system text, code text, display text)
     ON CONFLICT (system, code) DO UPDATE SET display = EXCLUDED.display`,
    [JSON.stringify(concepts)]);
}

// The stored name, or null when there is none.
export async function displayName(db: Db, system: string, code: string): Promise<string | null> {
  const { rows } = await db.query('SELECT display FROM concept WHERE system = $1 AND code = $2', [system, code]);
  return rows[0]?.display ?? null;
}
