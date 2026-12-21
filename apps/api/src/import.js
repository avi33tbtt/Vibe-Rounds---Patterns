const { validateBundle } = require('../../../packages/core/import/validate.js');
const { getBatch, rejectBatch, storeBatch, tablesExist } = require('./batches.js');

// params: { batch, count }. One chunk, so other apps never see half a batch.
const importJob = {
  total: () => 1,
  chunk: async (_index, p, _soFar, db) => {
    const batch = await getBatch(db, p.batch);
    if (!batch) throw new Error('No such batch');
    // Already ended by an earlier attempt.
    if (batch.state !== 'pending') return { problems: batch.state === 'rejected' ? ['The batch was rejected'] : [] };
    const problems = validateBundle(batch.upload);
    // Another app may have made these tables since the upload.
    if (!problems.length && await tablesExist(db, batch.suffix)) problems.push('A batch with this name already exists');
    if (problems.length) await rejectBatch(db, p.batch);
    else await storeBatch(db, batch);
    return { problems };
  },
  result: (soFar, p) => ({ batch: p.batch, stored: soFar.problems.length ? 0 : p.count, problems: soFar.problems }),
};

module.exports = { importJob };
