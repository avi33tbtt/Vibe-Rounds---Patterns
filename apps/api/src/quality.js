const { readElements } = require('./elements.js');

// Demo list, not reviewed (ND-6). A code from any other system is counted as "unknown system".
const KNOWN_SYSTEMS = ['http://snomed.info/sct', 'http://www.nlm.nih.gov/research/umls/rxnorm', 'http://loinc.org',
  'http://hl7.org/fhir/sid/cvx', 'http://hl7.org/fhir/sid/icd-10', 'http://hl7.org/fhir/sid/icd-10-cm'];

const PROBLEMS = ['missingDate', 'missingCode', 'missingName', 'unknownSystem'];

// Records with a gap, by resource type, with the patients they belong to. Groups of 1 to 4 patients are
// hidden (ND-2); none at all is shown as 0. A record with no coding system and code counts as no code.
// Covers the types held as elements; encounters and allergies are not among them.
async function readQuality(db, batchId) {
  const named = (await readElements(db, batchId)).filter((e) => e.identified).map((e) => `${e.system}|${e.code}`);
  const { rows } = await db.query(
    `WITH r AS (
       SELECT resource_type, patient_id, time_start IS NULL AS "missingDate", code IS NULL AS "missingCode",
         code IS NOT NULL AND NOT (system || '|' || code = ANY($2)) AS "missingName",
         code IS NOT NULL AND NOT (system = ANY($3)) AS "unknownSystem"
       FROM element_record WHERE batch_id = $1)
     SELECT resource_type AS "resourceType", count(*)::int AS records, count(DISTINCT patient_id)::int AS patients,
       ${PROBLEMS.map((p) => `count(*) FILTER (WHERE "${p}")::int AS "${p}",
       count(DISTINCT patient_id) FILTER (WHERE "${p}")::int AS "${p}Patients"`).join(', ')}
     FROM r GROUP BY resource_type ORDER BY resource_type`,
    [batchId, named, KNOWN_SYSTEMS]);
  const cell = (records, patients) => (patients > 0 && patients < 5 ? { records: null, patients: '<5' } : { records, patients });
  return rows.map((row) => ({
    resourceType: row.resourceType,
    all: cell(row.records, row.patients),
    ...Object.fromEntries(PROBLEMS.map((p) => [p, cell(row[p], row[`${p}Patients`])])),
  }));
}

module.exports = { readQuality };
