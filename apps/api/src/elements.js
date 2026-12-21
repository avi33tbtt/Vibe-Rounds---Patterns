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

// Value (with its unit) and status: two records that differ here are two data points.
function contentOf(r) {
  const values = Object.entries(r).filter(([key]) => key.startsWith('value') || key === 'component');
  return {
    ...Object.fromEntries(values), status: r.status, clinicalStatus: r.clinicalStatus,
    verificationStatus: r.verificationStatus,
  };
}

function toRecord(r, patient) {
  const [, field, times] = SOURCES[r.resourceType];
  const coding = r[field]?.coding?.find((c) => c.system && c.code);
  const [kind, start, end] = times(r).find((t) => t[1]) ?? [];
  return {
    resource_type: r.resourceType, resource_id: r.id, patient_id: patient, system: coding?.system,
    code: coding?.code, time_kind: kind, time_start: start, time_end: end, content: contentOf(r),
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
       system text, code text, time_kind text, time_start text, time_end text, content jsonb)
     ON CONFLICT DO NOTHING`,
    [batch.id, JSON.stringify(rows.map((row) => toRecord(row.json_content, row.patient_id)))]);
}

// The one count source (R4, ND-15; words as in docs/glossary.md). Every count comes from these points.
// A record with no code, time or content is never merged, so its own id is part of its key.
const POINTS = `WITH point AS (
  SELECT patient_id, resource_type, system, code, time_kind, time_start, time_end, count(*) AS copies
  FROM element_record WHERE batch_id = $1
  GROUP BY patient_id, resource_type, system, code, time_kind, time_start, time_end, content,
    CASE WHEN code IS NULL OR time_start IS NULL OR content IS NULL THEN resource_id END)`;
const COUNTS = `coalesce(sum(copies), 0)::int AS records, count(*)::int AS "dataPoints",
  count(DISTINCT patient_id)::int AS patients`;

// Totals for a whole batch.
async function countBatch(db, batchId) {
  const { rows } = await db.query(
    `${POINTS} SELECT ${COUNTS},
       count(DISTINCT (system, code)) FILTER (WHERE code IS NOT NULL)::int AS elements FROM point`,
    [batchId]);
  return rows[0];
}

// The one reader of the meaning layer (ND-13): views and analyses use this, not the fhir_* tables.
// meaning is null when no name is loaded; class and kind come from the rules at read time.
async function readElements(db, batchId, { classes } = {}) {
  // The other apps' SNOMED names are used when that table is there.
  const shared = (await db.query("SELECT to_regclass('snomed_concept') IS NOT NULL AS found")).rows[0].found;
  const { rows } = await db.query(
    `${POINTS}, element AS (
       SELECT system, code, ${COUNTS} FROM point WHERE code IS NOT NULL GROUP BY system, code)
     SELECT e.*, coalesce(c.display, ${shared ? '(SELECT max(display) FROM snomed_concept s WHERE s.code = e.code AND e.system = \'http://snomed.info/sct\')' : 'NULL'}) AS meaning
     FROM element e LEFT JOIN concept c ON c.system = e.system AND c.code = e.code
     ORDER BY e.system, e.code`,
    [batchId]);
  const elements = rows.map((row) => ({ ...row, ...classify(row.system, row.code) }));
  return classes ? elements.filter((e) => classes.includes(e.class)) : elements;
}

module.exports = { buildElements, countBatch, readElements };
