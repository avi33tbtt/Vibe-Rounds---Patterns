const { startLabGroups, addLabGroups, finishLabGroups } = require('../../../packages/core/labs/groups.js');
const { labDetail } = require('../../../packages/core/labs/detail.js');
const { flagOf } = require('../../../packages/core/labs/flag.js');
const { maskSmall } = require('../../../packages/core/elements/small-cells.js');
const { readElements } = require('./elements.js');

const SMALL = 5;
const mark = (row) => ({ ...row, ...(row.patients > 0 && row.patients < SMALL && { small: true }) });
const patientsIn = (rows) => new Set(rows.map((r) => r.patient)).size;

// Counts and flags for the owner who asked (ND-57), those of 1 to 4 patients marked. Percentiles are values, not
// counts, so they stay hidden under 5 patients.
function openUnits(records) {
  const masked = new Map(labDetail(records).map((u) => [u.unit, u]));
  return [...masked.values()].map(({ unit, spread }) => {
    const rows = records.filter((r) => (r.unit ?? null) === unit);
    const flags = Map.groupBy(rows, (r) => {
      const { source, flag } = flagOf(r.value, r.unit, r.flag ?? {});
      return JSON.stringify([source, flag]);
    });
    return mark({
      unit, patients: patientsIn(rows), records: rows.length, spread,
      flags: [...flags].sort(([a], [b]) => a.localeCompare(b)).map(([id, found]) => {
        const [source, flag] = JSON.parse(id);
        return mark({ source, flag, records: found.length, patients: patientsIn(found) });
      }),
    });
  });
}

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
      // In memory only: result() leaves it out, so it is never stored.
      ...(p.reveal && { open: {
        units: openUnits(rows),
        sameName: labs.filter(same).map((e) => mark({ system: e.system, code: e.code, patients: e.patients })),
      } }),
    };
  },
  result: ({ open: _open, ...masked }) => masked,
  shown: ({ open, ...masked }) => ({ ...masked, ...open }),
};

const PER_CHUNK = 50;

// One lab in two groups: patients with one element and not the other, as in the comparison.
// params: { batch, patients, system, code, first, second }.
const labGroupsJob = {
  total: (p) => Math.max(1, Math.ceil(p.patients / PER_CHUNK)),
  chunk: async (index, p, soFar, db) => {
    const { rows } = await db.query(
      `WITH slice AS (
         SELECT patient_id, bool_or(system = $4 AND code = $5) AS a, bool_or(system = $6 AND code = $7) AS b
         FROM element_record WHERE batch_id = $1 GROUP BY patient_id ORDER BY patient_id LIMIT $2 OFFSET $3)
       SELECT DISTINCT r.patient_id AS patient, CASE WHEN s.a THEN 0 ELSE 1 END AS "group", r.time_start,
         (r.content->'valueQuantity'->>'value')::float8 AS value, r.content->'valueQuantity'->>'unit' AS unit
       FROM slice s JOIN element_record r ON r.batch_id = $1 AND r.patient_id = s.patient_id
       WHERE s.a <> s.b AND r.system = $8 AND r.code = $9 AND r.resource_type = 'Observation'
         AND r.content->'valueQuantity'->>'value' IS NOT NULL`,
      [p.batch, PER_CHUNK, index * PER_CHUNK, p.first.system, p.first.code, p.second.system, p.second.code,
        p.system, p.code]);
    const byPatient = new Map([...Map.groupBy(rows, (r) => r.patient)]
      .map(([patient, mine]) => [patient, { group: mine[0].group, rows: mine }]));
    return addLabGroups(soFar ?? startLabGroups(), byPatient);
  },
  result: (state, p) => ({
    batch: p.batch, element: { system: p.system, code: p.code }, groups: [p.first, p.second], ...finishLabGroups(state),
  }),
};

module.exports = { labDetailJob, labGroupsJob };
