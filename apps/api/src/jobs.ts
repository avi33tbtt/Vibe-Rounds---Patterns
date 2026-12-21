import type { Db } from './sessions.ts';

export type State = 'queued' | 'running' | 'done' | 'failed' | 'cancelled';
export type Job = {
  id: string; owner: string; kind: string; params: any; state: State; progress: number;
  total: number | null; cancel_requested: boolean; attempt: number; result: any; error: string | null;
};
// What a worker holds after a claim. Writes are refused once someone else has claimed the job.
export type Claim = Pick<Job, 'id' | 'attempt'>;

const HELD = "id = $1 AND attempt = $2 AND state = 'running'";

export async function addJob(db: Db, owner: string, kind: string, params: object = {}): Promise<string> {
  const { rows } = await db.query('INSERT INTO job (owner, kind, params) VALUES ($1, $2, $3) RETURNING id',
    [owner, kind, JSON.stringify(params)]);
  return rows[0].id;
}

// The oldest queued job, or null. Two workers never get the same one.
export async function claimJob(db: Db): Promise<Job | null> {
  const { rows } = await db.query(
    `UPDATE job SET state = 'running', attempt = attempt + 1, heartbeat_at = now()
     WHERE id = (SELECT id FROM job WHERE state = 'queued' ORDER BY id LIMIT 1 FOR UPDATE SKIP LOCKED)
     RETURNING *`);
  return rows[0] ?? null;
}

// 'cancel' means stop now; 'lost' means this worker no longer holds the job.
export async function setProgress(db: Db, claim: Claim, progress: number, total: number): Promise<'go' | 'cancel' | 'lost'> {
  const { rows } = await db.query(
    `UPDATE job SET progress = $3, total = $4, heartbeat_at = now() WHERE ${HELD} RETURNING cancel_requested`,
    [claim.id, claim.attempt, progress, total]);
  if (!rows[0]) return 'lost';
  return rows[0].cancel_requested ? 'cancel' : 'go';
}

async function end(db: Db, claim: Claim, state: State, result: unknown, error: string | null): Promise<boolean> {
  const { rows } = await db.query(
    `UPDATE job SET state = $3, result = $4, error = $5, finished_at = now() WHERE ${HELD} RETURNING id`,
    [claim.id, claim.attempt, state, result === null ? null : JSON.stringify(result), error]);
  return rows.length === 1;
}

export const finishJob = (db: Db, claim: Claim, result: object) => end(db, claim, 'done', result, null);
export const failJob = (db: Db, claim: Claim, error: string) => end(db, claim, 'failed', null, error.slice(0, 500));
export const stopJob = (db: Db, claim: Claim) => end(db, claim, 'cancelled', null, null);

// The job, only for its owner.
export async function getJob(db: Db, id: string, owner: string): Promise<Job | null> {
  const { rows } = await db.query('SELECT * FROM job WHERE id = $1 AND owner = $2', [id, owner]);
  return rows[0] ?? null;
}

// A queued job is cancelled at once; a running one is asked to stop. False if not the owner's or already over.
export async function cancelJob(db: Db, id: string, owner: string): Promise<boolean> {
  const { rows } = await db.query(
    `UPDATE job SET cancel_requested = true,
       state = CASE WHEN state = 'queued' THEN 'cancelled' ELSE state END,
       finished_at = CASE WHEN state = 'queued' THEN now() ELSE finished_at END
     WHERE id = $1 AND owner = $2 AND state IN ('queued', 'running') RETURNING id`,
    [id, owner]);
  return rows.length === 1;
}

// Running jobs with no sign of life are queued again, or ended after maxAttempts or if a cancel was asked.
export async function recoverStale(db: Db, staleSeconds: number, maxAttempts = 3): Promise<void> {
  await db.query(
    `UPDATE job SET
       state = CASE WHEN cancel_requested THEN 'cancelled' WHEN attempt >= $2 THEN 'failed' ELSE 'queued' END,
       error = CASE WHEN NOT cancel_requested AND attempt >= $2 THEN 'Stopped responding' END,
       finished_at = CASE WHEN cancel_requested OR attempt >= $2 THEN now() END,
       progress = 0
     WHERE state = 'running' AND heartbeat_at < now() - make_interval(secs => $1)`,
    [staleSeconds, maxAttempts]);
}
