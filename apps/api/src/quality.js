const { readElements } = require('./elements.js');

// Demo list, not reviewed (ND-6). A code from any other system is counted as "unknown system".
const KNOWN_SYSTEMS = ['http://snomed.info/sct', 'http://www.nlm.nih.gov/research/umls/rxnorm', 'http://loinc.org',
  'http://hl7.org/fhir/sid/cvx', 'http://hl7.org/fhir/sid/icd-10', 'http://hl7.org/fhir/sid/icd-10-cm'];

const PROBLEMS = ['missingDate', 'missingCode', 'missingName', 'unknownSystem'];

// Records with a gap, by resource type, with the patients they belong to. Groups of 1 to 4 patients are
// hidden (ND-2); none at all is shown as 0. A record with no coding system and code counts as no code.
// Covers the types held as elements; encounters and allergies are not among them.
const cell = (records, patients) => (patients > 0 && patients < 5 ? { records: null, patients: '<5' } : { records, patients });

// How exact the recorded dates are, by length of the date as written in the source.
const PRECISION = { year: 'length(time_start) = 4', month: 'length(time_start) = 7', day: 'length(time_start) = 10',
  time: 'length(time_start) > 10' };

// Records that repeat another one exactly (same patient, code, times and content), beyond the first.
async function readDuplicates(db, batchId) {
  const { rows } = await db.query(
    `SELECT resource_type, sum(n - 1)::int AS records, count(DISTINCT patient_id)::int AS patients
     FROM (SELECT resource_type, patient_id, count(*) AS n FROM element_record
       WHERE batch_id = $1 AND code IS NOT NULL AND time_start IS NOT NULL AND content IS NOT NULL
       GROUP BY patient_id, resource_type, system, code, time_kind, time_start, time_end, content
       HAVING count(*) > 1) d
     GROUP BY resource_type`,
    [batchId]);
  return new Map(rows.map((r) => [r.resource_type, cell(r.records, r.patients)]));
}

// Numeric results with no unit, and codes recorded in more than one unit. Component values are not checked.
async function readLabUnits(db, batchId, meanings) {
  const values = `SELECT patient_id, system, code, content->'valueQuantity'->>'unit' AS unit FROM element_record
    WHERE batch_id = $1 AND resource_type = 'Observation' AND content->'valueQuantity'->>'value' IS NOT NULL`;
  const { rows: [missing] } = await db.query(
    `SELECT count(*)::int AS records, count(DISTINCT patient_id)::int AS patients FROM (${values}) v WHERE unit IS NULL`,
    [batchId]);
  const { rows } = await db.query(
    `SELECT system, code, array_agg(DISTINCT unit ORDER BY unit) AS units, count(DISTINCT patient_id)::int AS patients
     FROM (${values}) v WHERE code IS NOT NULL AND unit IS NOT NULL
     GROUP BY system, code HAVING count(DISTINCT unit) > 1 ORDER BY system, code`,
    [batchId]);
  return {
    missing: cell(missing.records, missing.patients),
    mixed: rows.map((r) => ({
      system: r.system, code: r.code, meaning: meanings.get(`${r.system}|${r.code}`) ?? null,
      units: r.units, patients: r.patients < 5 ? '<5' : r.patients,
    })),
  };
}

async function readQuality(db, batchId) {
  const meanings = new Map((await readElements(db, batchId)).filter((e) => e.identified)
    .map((e) => [`${e.system}|${e.code}`, e.meaning]));
  const named = [...meanings.keys()];
  const { rows } = await db.query(
    `WITH r AS (
       SELECT resource_type, patient_id, time_start, time_start IS NULL AS "missingDate", code IS NULL AS "missingCode",
         code IS NOT NULL AND NOT (system || '|' || code = ANY($2)) AS "missingName",
         code IS NOT NULL AND NOT (system = ANY($3)) AS "unknownSystem"
       FROM element_record WHERE batch_id = $1)
     SELECT resource_type AS "resourceType", count(*)::int AS records, count(DISTINCT patient_id)::int AS patients,
       ${PROBLEMS.map((p) => `count(*) FILTER (WHERE "${p}")::int AS "${p}",
       count(DISTINCT patient_id) FILTER (WHERE "${p}")::int AS "${p}Patients"`).join(', ')},
       ${Object.entries(PRECISION).map(([k, where]) => `count(*) FILTER (WHERE ${where})::int AS "${k}",
       count(DISTINCT patient_id) FILTER (WHERE ${where})::int AS "${k}Patients"`).join(', ')}
     FROM r GROUP BY resource_type ORDER BY resource_type`,
    [batchId, named, KNOWN_SYSTEMS]);
  const duplicates = await readDuplicates(db, batchId);
  const types = rows.map((row) => {
    const precision = Object.keys(PRECISION).map((k) => [k, cell(row[k], row[`${k}Patients`])]);
    // The parts add up to a known total, so one hidden part hides them all.
    const hidden = precision.some(([, c]) => c.records === null);
    return {
      resourceType: row.resourceType,
      all: cell(row.records, row.patients),
      ...Object.fromEntries(PROBLEMS.map((p) => [p, cell(row[p], row[`${p}Patients`])])),
      duplicates: duplicates.get(row.resourceType) ?? cell(0, 0),
      precision: hidden ? null : Object.fromEntries(precision),
    };
  });
  return { types, labUnits: await readLabUnits(db, batchId, meanings) };
}

module.exports = { readQuality };
