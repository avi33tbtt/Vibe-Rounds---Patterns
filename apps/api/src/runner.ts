import { setImmediate as yieldTurn } from 'node:timers/promises';
import { importJob } from './import.ts';
import { claimJob, failJob, finishJob, recoverStale, setProgress, stopJob } from './jobs.ts';
import type { Db } from './sessions.ts';

// A job kind is a number of chunks. Each chunk must finish well within STALE_SECONDS.
// A job that is recovered starts again from the first chunk.
export type Handler = {
  total: (params: any) => number;
  chunk: (index: number, params: any, soFar: any, db: Db) => Promise<any>;
  result: (soFar: any, params: any) => object;
};

const STALE_SECONDS = 300;

// Harmless job used to check the runner: counts its own chunks.
export const testJob: Handler = {
  total: (p) => {
    const n = p?.chunks ?? 5;
    if (!Number.isInteger(n) || n < 1 || n > 1000) throw new Error('chunks must be 1 to 1000');
    return n;
  },
  chunk: async (_i, _p, soFar) => (soFar ?? 0) + 1,
  result: (soFar) => ({ counted: soFar }),
};

export const handlers: Record<string, Handler> = { test: testJob, import: importJob };

// Runs one queued job to its end. False if there was none.
export async function runOne(db: Db, kinds: Record<string, Handler> = handlers): Promise<boolean> {
  await recoverStale(db, STALE_SECONDS);
  const job = await claimJob(db);
  if (!job) return false;
  try {
    if (!Object.hasOwn(kinds, job.kind)) throw new Error(`Unknown job kind: ${job.kind}`);
    const handler = kinds[job.kind];
    const total = handler.total(job.params);
    let soFar: any;
    for (let done = 0; ; done++) {
      const state = await setProgress(db, job, done, total);
      if (state === 'lost') return true;
      if (state === 'cancel') {
        await stopJob(db, job);
        return true;
      }
      if (done === total) break;
      soFar = await handler.chunk(done, job.params, soFar, db);
      await yieldTurn(); // let requests through between chunks
    }
    await finishJob(db, job, handler.result(soFar, job.params));
  } catch (error) {
    // The detail goes to the server log only; it could quote data.
    console.error(`Job ${job.id} failed: ${(error as Error).message}`);
    await failJob(db, job, 'The job failed');
  }
  return true;
}

// Works through the queue, one job at a time. Returns a function that stops it.
export function startRunner(db: Db, idleMs = 1000): () => void {
  let stopped = false;
  let timer: NodeJS.Timeout | undefined;
  const tick = async () => {
    let worked = false;
    try {
      worked = await runOne(db);
    } catch (error) {
      console.error(`Job runner: ${(error as Error).message}`);
    }
    if (!stopped) timer = setTimeout(tick, worked ? 0 : idleMs);
  };
  void tick();
  return () => {
    stopped = true;
    clearTimeout(timer);
  };
}
