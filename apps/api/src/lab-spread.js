const { startSpread, addSpread, finishSpread } = require('../../../packages/core/labs/spread.js');

const PER_CHUNK = 50;
const total = (p) => Math.max(1, Math.ceil(p.patients / PER_CHUNK));

// Numeric results of the given labs, for one slice of all patients, as Map(patient -> rows).
async function readValues(db, batchId, labs, offset) {
  const { rows } = await db.query(
    `SELECT DISTINCT patient_id AS patient, system, code, resource_id,
       (content->'valueQuantity'->>'value')::float8 AS value, content->'valueQuantity'->>'unit' AS unit
     FROM element_record
     WHERE batch_id = $1 AND resource_type = 'Observation' AND content->'valueQuantity'->>'value' IS NOT NULL
       AND (system, code) IN (SELECT * FROM unnest($4::text[], $5::text[]))
       AND patient_id IN (
         SELECT DISTINCT patient_id FROM element_record WHERE batch_id = $1 ORDER BY patient_id LIMIT $2 OFFSET $3)`,
    [batchId, PER_CHUNK, offset, labs.map((l) => l.system), labs.map((l) => l.code)]);
  return Map.groupBy(rows, (r) => r.patient);
}

// params: { batch, patients, system, code }.
const labSpreadJob = {
  total,
  chunk: async (index, p, soFar, db) =>
    addSpread(soFar ?? startSpread(), await readValues(db, p.batch, [p], index * PER_CHUNK)),
  result: (state, p) => ({ batch: p.batch, element: { system: p.system, code: p.code }, ...finishSpread(state) }),
};

module.exports = { PER_CHUNK, total, readValues, labSpreadJob };
