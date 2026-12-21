// Test helper: a batch with one uploaded Bundle, ready for the import job.
const { normalise } = require('../../../packages/core/import/normalise.js');
const { addBatch, addPart } = require('../src/batches.js');

async function upload(db, owner, kind, name, count, bundle) {
  const batch = await addBatch(db, owner, kind, name, count);
  await addPart(db, batch, normalise(bundle).resources.map((r) => ({ ...r, digest: r.id })));
  return batch;
}

module.exports = { upload };
