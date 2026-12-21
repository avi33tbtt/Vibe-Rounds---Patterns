import type { Db } from './sessions.ts';

export type Batch = {
  id: string; owner: string; data_kind: 'synthetic'; state: 'pending' | 'complete' | 'rejected';
  resource_count: number; upload: unknown;
};

// The attestation is part of the batch row, so no batch can exist without it.
export async function addBatch(db: Db, owner: string, dataKind: string, count: number, upload: object): Promise<string> {
  const { rows } = await db.query(
    'INSERT INTO batch (owner, data_kind, resource_count, upload) VALUES ($1, $2, $3, $4) RETURNING id',
    [owner, dataKind, count, JSON.stringify(upload)]);
  return rows[0].id;
}

export async function getBatch(db: Db, id: string): Promise<Batch | null> {
  const { rows } = await db.query('SELECT * FROM batch WHERE id = $1', [id]);
  return rows[0] ?? null;
}

// Copies entries from..from+size-1 of the upload. Safe to run again after a restart.
export async function storeEntries(db: Db, id: string, from: number, size: number): Promise<void> {
  await db.query(
    `INSERT INTO raw_resource (batch_id, resource_type, resource_id, content)
     SELECT b.id, e.item->'resource'->>'resourceType', e.item->'resource'->>'id', e.item->'resource'
     FROM batch b, jsonb_array_elements(b.upload->'entry') WITH ORDINALITY AS e(item, n)
     WHERE b.id = $1 AND e.n > $2 AND e.n <= $2 + $3
     ON CONFLICT DO NOTHING`,
    [id, from, size]);
}

export async function endBatch(db: Db, id: string, state: 'complete' | 'rejected'): Promise<void> {
  await db.query(
    "UPDATE batch SET state = $2, upload = NULL, completed_at = now() WHERE id = $1 AND state = 'pending'",
    [id, state]);
}
