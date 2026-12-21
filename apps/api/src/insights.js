// Rows for the insight routes (plan section 14). Read only and parameterised. The choosing itself is in
// packages/core/insights/select.js.

// Map(patient -> rows) for patients with at least one ticked element, one row per patient and element.
// group is "diagnosis" for a condition record, "finding" for an observation with no number (on any of that
// patient's records of the code), else null.
async function readInsightRows(db, batchId, selected) {
  const { rows } = await db.query(
    `SELECT patient_id, system, code,
       CASE WHEN bool_or(resource_type = 'Condition') THEN 'diagnosis'
         WHEN bool_or(resource_type = 'Observation')
           AND NOT coalesce(bool_or(content ? 'valueQuantity' OR content ? 'valueInteger'), false) THEN 'finding'
       END AS "group"
     FROM element_record
     WHERE batch_id = $1 AND code IS NOT NULL AND patient_id IN (
       SELECT patient_id FROM element_record
       WHERE batch_id = $1 AND (system, code) IN (SELECT * FROM unnest($2::text[], $3::text[])))
     GROUP BY patient_id, system, code`,
    [batchId, selected.map((e) => e.system), selected.map((e) => e.code)]);
  return Map.groupBy(rows, (r) => r.patient_id);
}

// The data points of the ticked elements for these patients. A repeated record is one data point, by the
// same rule as every other count (ND-15).
async function readInsightPoints(db, batchId, selected, patientIds) {
  const { rows } = await db.query(
    `SELECT patient_id AS "patientId", system, code, time_kind AS "timeKind", time_start AS time, content
     FROM element_record
     WHERE batch_id = $1 AND patient_id = ANY($4::text[])
       AND (system, code) IN (SELECT * FROM unnest($2::text[], $3::text[]))
     GROUP BY patient_id, resource_type, system, code, time_kind, time_start, time_end, content,
       CASE WHEN time_start IS NULL OR content IS NULL THEN resource_id END
     ORDER BY system, code, patient_id, time_start NULLS LAST, content::text`,
    [batchId, selected.map((e) => e.system), selected.map((e) => e.code), patientIds]);
  return rows;
}

module.exports = { readInsightPoints, readInsightRows };
