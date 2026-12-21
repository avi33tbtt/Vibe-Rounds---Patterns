const { classify } = require('../../../packages/core/elements/classify.js');

// Resource type -> its table, where the code is, and [time kind, start, end] choices in order of preference.
const SOURCES = {
  Condition: ['diagnosis', 'code', (r) => [['onset', r.onsetDateTime, r.abatementDateTime], ['recorded', r.recordedDate]]],
  Observation: ['observation', 'code', (r) => [['effective', r.effectiveDateTime], ['recorded', r.issued]]],
  MedicationRequest: ['medication', 'medicationCodeableConcept', (r) => [['recorded', r.authoredOn]]],
  Procedure: ['procedure', 'code',
    (r) => [['effective', r.performedDateTime ?? r.performedPeriod?.start, r.performedPeriod?.end]]],
  Immunization: ['immunization', 'vaccineCode', (r) => [['effective', r.occurrenceDateTime]]],
};

function toRecord(r, patient) {
  const [, field, times] = SOURCES[r.resourceType];
  const coding = r[field]?.coding?.find((c) => c.system && c.code);
  const [kind, start, end] = times(r).find((t) => t[1]) ?? [];
  return {
    resource_type: r.resourceType, resource_id: r.id, patient_id: patient, system: coding?.system,
    code: coding?.code, time_kind: kind, time_start: start, time_end: end,
  };
}

// Reads the shared batch tables and writes all records in one statement. Safe to run again.
async function buildElements(db, batch) {
  const sql = Object.values(SOURCES)
    .map(([table]) => `SELECT patient_id, json_content FROM fhir_${table}_${batch.suffix}`).join(' UNION ALL ');
  const { rows } = await db.query(sql);
  await db.query(
    `INSERT INTO element_record
     SELECT $1, x.* FROM jsonb_to_recordset($2) AS x(resource_type text, resource_id text, patient_id text,
       system text, code text, time_kind text, time_start text, time_end text)
     ON CONFLICT DO NOTHING`,
    [batch.id, JSON.stringify(rows.map((row) => toRecord(row.json_content, row.patient_id)))]);
}

// The one reader of the meaning layer (ND-13): views and analyses use this, not the fhir_* tables.
// meaning is null when no name is loaded; class and kind come from the rules at read time.
async function readElements(db, batchId, { classes } = {}) {
  // The other apps' SNOMED names are used when that table is there.
  const shared = (await db.query("SELECT to_regclass('snomed_concept') IS NOT NULL AS found")).rows[0].found;
  const { rows } = await db.query(
    `SELECT e.system, e.code, count(*)::int AS records, count(DISTINCT e.patient_id)::int AS patients,
       coalesce(max(c.display), ${shared ? 'max(s.display)' : 'NULL'}) AS meaning
     FROM element_record e
     LEFT JOIN concept c ON c.system = e.system AND c.code = e.code
     ${shared ? "LEFT JOIN snomed_concept s ON e.system = 'http://snomed.info/sct' AND s.code = e.code" : ''}
     WHERE e.batch_id = $1 AND e.code IS NOT NULL
     GROUP BY e.system, e.code ORDER BY e.system, e.code`,
    [batchId]);
  const elements = rows.map((row) => ({ ...row, ...classify(row.system, row.code) }));
  return classes ? elements.filter((e) => classes.includes(e.class)) : elements;
}

module.exports = { buildElements, readElements };
