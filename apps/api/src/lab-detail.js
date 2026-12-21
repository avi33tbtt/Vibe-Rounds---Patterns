const { labDetail } = require('../../../packages/core/labs/detail.js');
const { maskSmall } = require('../../../packages/core/elements/small-cells.js');
const { readElements } = require('./elements.js');

// One lab element across a batch. params: { batch, system, code }. Exact repeats count once. The stored
// result is already masked (ND-2). "sameName" lists other lab codes with the same name, a possible mismatch.
const labDetailJob = {
  total: () => 1,
  chunk: async (_index, p, _soFar, db) => {
    const { rows } = await db.query(
      `SELECT DISTINCT patient_id AS patient, time_start, (content->'valueQuantity'->>'value')::float8 AS value,
         content->'valueQuantity'->>'unit' AS unit, flag
       FROM element_record
       WHERE batch_id = $1 AND system = $2 AND code = $3 AND resource_type = 'Observation'
         AND content->'valueQuantity'->>'value' IS NOT NULL`,
      [p.batch, p.system, p.code]);
    const labs = await readElements(db, p.batch, { resourceType: 'Observation' });
    const mine = labs.find((e) => e.system === p.system && e.code === p.code);
    const same = (e) => e !== mine && e.identified && e.meaning.toLowerCase() === mine?.meaning?.toLowerCase();
    return {
      batch: p.batch,
      element: { system: p.system, code: p.code, meaning: mine?.meaning ?? null },
      units: labDetail(rows),
      sameName: labs.filter(same).map((e) => ({ system: e.system, code: e.code, patients: maskSmall(e).patients })),
    };
  },
  result: (state) => state,
};

module.exports = { labDetailJob };
