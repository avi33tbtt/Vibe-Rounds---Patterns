const { batchTablesSql } = require('./shared-tables.js');

// Same naming rule as the other apps; lower case because PostgreSQL folds table names.
function suffixFor(name) {
  const s = String(name ?? '').replace(/[^a-zA-Z0-9]/g, '_').replace(/^_+|_+$/g, '').toLowerCase();
  return s.length >= 1 && s.length <= 30 ? s : null;
}

// True if any app already has tables under this name.
async function tablesExist(db, suffix) {
  const { rows } = await db.query('SELECT to_regclass($1) IS NOT NULL AS found', [`fhir_patient_${suffix}`]);
  return rows[0].found;
}

// The attestation is part of the batch row, so no batch can exist without it.
async function addBatch(db, owner, dataKind, name, count, upload) {
  const { rows } = await db.query(
    `INSERT INTO batch (owner, data_kind, name, suffix, resource_count, upload)
     VALUES ($1, $2, $3, $4, $5, $6) RETURNING id`,
    [owner, dataKind, name, suffixFor(name), count, JSON.stringify(upload)]);
  return rows[0].id;
}

async function getBatch(db, id) {
  const { rows } = await db.query('SELECT * FROM batch WHERE id = $1', [id]);
  return rows[0] ?? null;
}

// Dates are read the same way the other apps read them.
function day(v) {
  const m = String(v ?? '').match(/^(\d{4})(?:-(\d{2}))?(?:-(\d{2}))?/);
  if (!m) return null;
  const month = m[2] || '01', date = m[3] || '01';
  return +month >= 1 && +month <= 12 && +date >= 1 && +date <= 31 ? `${m[1]}-${month}-${date}` : null;
}
function time(v) {
  const d = day(v);
  const t = d && String(v).match(/T(\d{2}:\d{2}(?::\d{2})?)/);
  return t ? `${d} ${t[1]}` : d;
}
const patientOf = (r) => (r.subject ?? r.patient)?.reference?.replace(/^Patient\//, '') ?? 'unknown';
const coding = (concept) => concept?.coding?.[0] ?? {};

// Resource type -> table and the columns it fills beyond the common ones.
const TABLES = {
  Patient: ['patient', (r) => ({
    patient_id: r.id, gender: r.gender ?? 'unknown', birth_date: day(r.birthDate), address: r.address?.[0] ?? null,
  })],
  Condition: ['diagnosis', (r) => ({
    code: coding(r.code).code, code_system: coding(r.code).system, onset_date: day(r.onsetDateTime ?? r.recordedDate),
  })],
  Observation: ['observation', (r) => ({
    code: coding(r.code).code, code_system: coding(r.code).system, value: r.valueQuantity?.value,
    unit: r.valueQuantity?.unit, effective_date: time(r.effectiveDateTime ?? r.issued),
  })],
  MedicationRequest: ['medication', (r) => ({
    medication_code: coding(r.medicationCodeableConcept).code, prescribed_date: time(r.effectiveDateTime ?? r.authoredOn),
  })],
  Procedure: ['procedure', (r) => ({
    code: coding(r.code).code, performed_date: time(r.performedDateTime ?? r.performedPeriod?.start),
  })],
  Immunization: ['immunization', (r) => ({
    vaccine_code: coding(r.vaccineCode).code, occurrence_date: time(r.occurrenceDateTime),
  })],
};

// Writes every row and marks the batch complete in one statement: all of it or none of it.
async function storeBatch(db, batch) {
  await db.query(batchTablesSql(batch.suffix));
  const byTable = new Map();
  for (const { resource: r } of batch.upload.entry) {
    const [table, fill] = TABLES[r.resourceType];
    const row = {
      fhir_resource_id: r.id, fhir_resource_type: r.resourceType, patient_id: patientOf(r),
      ...fill(r), json_content: r, ingestion_batch_id: batch.name,
    };
    byTable.set(table, [...(byTable.get(table) ?? []), row]);
  }
  const inserts = [...byTable].map(([table, rows], i) => {
    const name = `fhir_${table}_${batch.suffix}`;
    const columns = Object.keys(rows[0]).join(', ');
    return `i${i} AS (INSERT INTO ${name} (${columns}) SELECT ${columns} FROM jsonb_populate_recordset(NULL::${name}, $${i + 2}))`;
  });
  await db.query(
    `WITH ${inserts.join(', ')}
     UPDATE batch SET state = 'complete', upload = NULL, completed_at = now() WHERE id = $1 AND state = 'pending'`,
    [batch.id, ...[...byTable.values()].map((rows) => JSON.stringify(rows))]);
}

async function rejectBatch(db, id) {
  await db.query(
    "UPDATE batch SET state = 'rejected', upload = NULL, completed_at = now() WHERE id = $1 AND state = 'pending'",
    [id]);
}

module.exports = { suffixFor, tablesExist, addBatch, getBatch, storeBatch, rejectBatch };
