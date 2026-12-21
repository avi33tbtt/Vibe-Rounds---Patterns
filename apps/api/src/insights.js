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

module.exports = { readInsightRows };
