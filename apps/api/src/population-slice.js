// The patients of one chunk of a population job: the filtered ids when the job has them, else the whole batch.
async function sliceOf(db, p, index, size) {
  if (p.ids) return p.ids.slice(index * size, (index + 1) * size);
  const { rows } = await db.query(
    'SELECT DISTINCT patient_id FROM element_record WHERE batch_id = $1 ORDER BY patient_id LIMIT $2 OFFSET $3',
    [p.batch, size, index * size]);
  return rows.map((r) => r.patient_id);
}

module.exports = { sliceOf };
