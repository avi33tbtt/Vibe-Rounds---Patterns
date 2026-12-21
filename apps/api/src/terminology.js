// One statement, so a file with a bad row loads nothing. A later load replaces the name.
async function loadConcepts(db, concepts) {
  await db.query(
    `INSERT INTO concept (system, code, display)
     SELECT system, code, display FROM jsonb_to_recordset($1) AS c(system text, code text, display text)
     ON CONFLICT (system, code) DO UPDATE SET display = EXCLUDED.display`,
    [JSON.stringify(concepts)]);
}

// The stored name, or null when there is none.
async function displayName(db, system, code) {
  const { rows } = await db.query('SELECT display FROM concept WHERE system = $1 AND code = $2', [system, code]);
  return rows[0]?.display ?? null;
}

module.exports = { loadConcepts, displayName };
