// Saved method runs (row P26.4a). Runs are only added, never changed (ND-4). Callers check that the batch
// belongs to the signed-in account; reads are by owner all the same.

// Saving the same job twice (a recovered job) keeps the first.
async function saveRun(db, { owner, batch, job, method, version, settings, seed = null, result }) {
  await db.query(
    `INSERT INTO method_run (owner, batch_id, job_id, method, version, settings, seed, result)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8) ON CONFLICT (job_id) DO NOTHING`,
    [owner, batch, job, method, version, JSON.stringify(settings), seed, JSON.stringify(result)]);
}

async function listRuns(db, batch, owner, method) {
  const { rows } = await db.query(
    `SELECT id, method, version, settings, seed, result, created_at AS "createdAt" FROM method_run
     WHERE batch_id = $1 AND owner = $2 AND method = $3 ORDER BY id DESC LIMIT 20`, [batch, owner, method]);
  return rows;
}

module.exports = { saveRun, listRuns };
