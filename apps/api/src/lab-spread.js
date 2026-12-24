const { startSpread, addSpread, finishSpread } = require('../../../packages/core/labs/spread.js');

const { startScatter, addScatter, finishScatter } = require('../../../packages/core/labs/scatter.js');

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

const spreadOf = (state, p, open) =>
  ({ batch: p.batch, element: { system: p.system, code: p.code }, ...finishSpread(state, open) });
const scatterOf = (state, p, open) => ({ batch: p.batch, labs: [p.first, p.second], ...finishScatter(state, open) });

// params: { batch, patients, system, code }.
const labSpreadJob = {
  total,
  chunk: async (index, p, soFar, db) =>
    addSpread(soFar ?? startSpread(), await readValues(db, p.batch, [p], index * PER_CHUNK)),
  result: (state, p) => spreadOf(state, p),
  shown: (state, p) => spreadOf(state, p, true), // held in memory only (ND-57)
};

// params: { batch, patients, first, second }: two labs.
const labScatterJob = {
  total,
  chunk: async (index, p, soFar, db) => addScatter(soFar ?? startScatter(),
    await readValues(db, p.batch, [p.first, p.second], index * PER_CHUNK), p.first, p.second),
  result: (state, p) => scatterOf(state, p),
  shown: (state, p) => scatterOf(state, p, true),
};

module.exports = { labSpreadJob, labScatterJob };
