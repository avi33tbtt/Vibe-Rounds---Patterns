// The attestation is part of the batch row, so no batch can exist without it.
async function addBatch(db, owner, dataKind, count, upload) {
  const { rows } = await db.query(
    'INSERT INTO batch (owner, data_kind, resource_count, upload) VALUES ($1, $2, $3, $4) RETURNING id',
    [owner, dataKind, count, JSON.stringify(upload)]);
  return rows[0].id;
}

async function getBatch(db, id) {
  const { rows } = await db.query('SELECT * FROM batch WHERE id = $1', [id]);
  return rows[0] ?? null;
}

// Copies entries from..from+size-1 of the upload. Safe to run again after a restart.
async function storeEntries(db, id, from, size) {
  await db.query(
    `INSERT INTO raw_resource (batch_id, resource_type, resource_id, content)
     SELECT b.id, e.item->'resource'->>'resourceType', e.item->'resource'->>'id', e.item->'resource'
     FROM batch b, jsonb_array_elements(b.upload->'entry') WITH ORDINALITY AS e(item, n)
     WHERE b.id = $1 AND e.n > $2 AND e.n <= $2 + $3
     ON CONFLICT DO NOTHING`,
    [id, from, size]);
}

async function endBatch(db, id, state) {
  await db.query(
    "UPDATE batch SET state = $2, upload = NULL, completed_at = now() WHERE id = $1 AND state = 'pending'",
    [id, state]);
}

module.exports = { addBatch, getBatch, storeEntries, endBatch };
