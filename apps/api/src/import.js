import { validateBundle } from '../../../packages/core/import/validate.js';
import { endBatch, getBatch, storeEntries } from './batches.js';

export const CHUNK = 100;

// params: { batch, count }. Everything is checked before the first row is stored.
export const importJob = {
  total: (p) => Math.ceil(p.count / CHUNK),
  chunk: async (index, p, soFar, db) => {
    const batch = await getBatch(db, p.batch);
    if (!batch) throw new Error('No such batch');
    if (batch.state !== 'pending') {
      // Already ended by an earlier attempt.
      return { problems: batch.state === 'rejected' ? ['The batch was rejected'] : [] };
    }
    const problems = soFar?.problems ?? validateBundle(batch.upload);
    if (problems.length) {
      await endBatch(db, p.batch, 'rejected');
      return { problems };
    }
    await storeEntries(db, p.batch, index * CHUNK, CHUNK);
    if ((index + 1) * CHUNK >= p.count) await endBatch(db, p.batch, 'complete');
    return { problems };
  },
  result: (soFar, p) => soFar.problems.length
    ? { batch: p.batch, stored: 0, problems: soFar.problems }
    : { batch: p.batch, stored: p.count, problems: [] },
};
