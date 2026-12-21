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

module.exports = { buildElements };
