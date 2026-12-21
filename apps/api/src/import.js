const { buildElements } = require('./elements.js');
const { completeBatch, getBatch, readPart, rejectBatch, storeResources, tablesExist } = require('./batches.js');

// params: { batch, parts, count }. One chunk per uploaded file, then one that marks the batch complete.
// This app shows a batch only once it is complete. Storing a part again changes nothing.
const importJob = {
  total: (p) => p.parts + 1,
  chunk: async (index, p, soFar, db) => {
    const batch = await getBatch(db, p.batch);
    if (!batch) throw new Error('No such batch');
    if (batch.state !== 'pending') return { problems: batch.state === 'rejected' ? ['The batch was rejected'] : [] };
    if (index === 0) {
      // Another app may have made these tables since the upload. Rows of our own mean this is a restart.
      const { rows } = await db.query('SELECT 1 FROM element_record WHERE batch_id = $1 LIMIT 1', [batch.id]);
      if (!rows.length && await tablesExist(db, batch.suffix)) {
        await rejectBatch(db, batch.id);
        return { problems: ['A batch with this name already exists'] };
      }
    }
    if (index === p.parts) await completeBatch(db, batch.id);
    else {
      const resources = await readPart(db, batch.id, index);
      await storeResources(db, batch, resources);
      await buildElements(db, batch, resources);
    }
    return soFar ?? { problems: [] };
  },
  result: (soFar, p) => ({ batch: p.batch, stored: soFar.problems.length ? 0 : p.count, problems: soFar.problems }),
};

module.exports = { importJob };
