// What a worker holds after a claim. Writes are refused once someone else has claimed the job.

const HELD = "id = $1 AND attempt = $2 AND state = 'running'";

async function addJob(db, owner, kind, params = {}) {
  const { rows } = await db.query('INSERT INTO job (owner, kind, params) VALUES ($1, $2, $3) RETURNING id',
    [owner, kind, JSON.stringify(params)]);
  return rows[0].id;
}

// The oldest queued job, or null. Two workers never get the same one.
async function claimJob(db) {
  const { rows } = await db.query(
    `UPDATE job SET state = 'running', attempt = attempt + 1, heartbeat_at = now()
     WHERE id = (SELECT id FROM job WHERE state = 'queued' ORDER BY id LIMIT 1 FOR UPDATE SKIP LOCKED)
     RETURNING *`);
  return rows[0] ?? null;
}

// 'cancel' means stop now; 'lost' means this worker no longer holds the job.
async function setProgress(db, claim, progress, total) {
  const { rows } = await db.query(
    `UPDATE job SET progress = $3, total = $4, heartbeat_at = now() WHERE ${HELD} RETURNING cancel_requested`,
    [claim.id, claim.attempt, progress, total]);
  if (!rows[0]) return 'lost';
  return rows[0].cancel_requested ? 'cancel' : 'go';
}

async function end(db, claim, state, result, error) {
  const { rows } = await db.query(
    `UPDATE job SET state = $3, result = $4, error = $5, finished_at = now() WHERE ${HELD} RETURNING id`,
    [claim.id, claim.attempt, state, result === null ? null : JSON.stringify(result), error]);
  return rows.length === 1;
}

const finishJob = (db, claim, result) => end(db, claim, 'done', result, null);
const failJob = (db, claim, error) => end(db, claim, 'failed', null, error.slice(0, 500));
const stopJob = (db, claim) => end(db, claim, 'cancelled', null, null);

// The job, only for its owner.
async function getJob(db, id, owner) {
  const { rows } = await db.query('SELECT * FROM job WHERE id = $1 AND owner = $2', [id, owner]);
  return rows[0] ?? null;
}

// A queued job is cancelled at once; a running one is asked to stop. False if not the owner's or already over.
async function cancelJob(db, id, owner) {
  const { rows } = await db.query(
    `UPDATE job SET cancel_requested = true,
       state = CASE WHEN state = 'queued' THEN 'cancelled' ELSE state END,
       finished_at = CASE WHEN state = 'queued' THEN now() ELSE finished_at END
     WHERE id = $1 AND owner = $2 AND state IN ('queued', 'running') RETURNING id`,
    [id, owner]);
  return rows.length === 1;
}

// Running jobs with no sign of life are queued again, or ended after maxAttempts or if a cancel was asked.
async function recoverStale(db, staleSeconds, maxAttempts = 3) {
  await db.query(
    `UPDATE job SET
       state = CASE WHEN cancel_requested THEN 'cancelled' WHEN attempt >= $2 THEN 'failed' ELSE 'queued' END,
       error = CASE WHEN NOT cancel_requested AND attempt >= $2 THEN 'Stopped responding' END,
       finished_at = CASE WHEN cancel_requested OR attempt >= $2 THEN now() END,
       progress = 0
     WHERE state = 'running' AND heartbeat_at < now() - make_interval(secs => $1)`,
    [staleSeconds, maxAttempts]);
}

module.exports = { addJob, claimJob, setProgress, finishJob, failJob, stopJob, getJob, cancelJob, recoverStale };
