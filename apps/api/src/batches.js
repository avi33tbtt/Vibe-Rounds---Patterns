const { batchTablesSql, batchTableNames } = require('./shared-tables.js');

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
async function addBatch(db, owner, dataKind, name, count) {
  const { rows } = await db.query(
    `INSERT INTO batch (owner, data_kind, name, suffix, resource_count)
     VALUES ($1, $2, $3, $4, $5) RETURNING id`,
    [owner, dataKind, name, suffixFor(name), count]);
  return rows[0].id;
}

// Frees a name held by this person's own upload that will never finish: rejected, abandoned, failed or cancelled.
// Tables are dropped only when this batch's import made them. Safe to run again if it stops part way.
async function clearUnused(db, owner, suffix) {
  const { rows: [batch] } = await db.query(
    `SELECT b.id, b.tables_made FROM batch b WHERE b.owner = $1 AND b.suffix = $2 AND (b.state = 'rejected' OR b.state = 'pending'
       AND NOT EXISTS (SELECT 1 FROM job j WHERE j.kind = 'import' AND j.params->>'batch' = b.id::text
         AND j.state IN ('queued', 'running')))`,
    [owner, suffix]);
  if (!batch) return;
  if (batch.tables_made) await db.query(`DROP TABLE IF EXISTS ${batchTableNames(suffix).join(', ')}`);
  await db.query('DELETE FROM element_record WHERE batch_id = $1', [batch.id]);
  await db.query('DELETE FROM batch WHERE id = $1', [batch.id]);
}

// Saves one file's records. False, saving nothing, if a patient id belongs to different data in an earlier file.
// Any other record id already used for another patient gets the patient added to it.
async function addPart(db, batchId, items) {
  const patientOfItem = (r) => (r.resourceType === 'Patient' ? r.id : r.subject.reference.slice('Patient/'.length));
  const keys = items.map((r) => `${r.resourceType}/${r.id}`);
  const { rows } = await db.query('SELECT key, patient, digest FROM upload_id WHERE batch_id = $1 AND key = ANY($2)', [batchId, keys]);
  const used = new Map(rows.map((r) => [r.key, r]));
  const ids = [];
  const resources = [];
  for (const [i, item] of items.entries()) {
    const { digest, ...resource } = item;
    const patient = patientOfItem(resource);
    const before = used.get(keys[i]);
    if (before && resource.resourceType === 'Patient' && before.digest !== digest) return false;
    if (before && before.patient !== patient) resource.id = `${resource.id}~${patient}`.slice(0, 255);
    ids.push({ key: `${resource.resourceType}/${resource.id}`, patient, digest });
    resources.push(resource);
  }
  // PostgreSQL text cannot hold the zero character.
  const json = JSON.stringify(resources, (_k, v) => (typeof v === 'string' ? v.replaceAll('\u0000', '') : v));
  await db.query(
    `WITH i AS (INSERT INTO upload_id SELECT $1, x.* FROM jsonb_to_recordset($2) AS x(key text, patient text, digest text)
                ON CONFLICT DO NOTHING),
          b AS (UPDATE batch SET resource_count = (SELECT count(*) FROM upload_id WHERE batch_id = $1) + $4 WHERE id = $1)
     INSERT INTO upload_part SELECT $1, count(*), $3 FROM upload_part WHERE batch_id = $1`,
    [batchId, JSON.stringify(ids), json, ids.filter((x) => !used.has(x.key)).length]);
  return true;
}

async function readPart(db, batchId, part) {
  const { rows } = await db.query('SELECT resources FROM upload_part WHERE batch_id = $1 AND part = $2', [batchId, part]);
  if (!rows[0]) throw new Error('A part of the upload is missing');
  return rows[0].resources;
}

async function getBatch(db, id) {
  const { rows } = await db.query('SELECT * FROM batch WHERE id = $1', [id]);
  return rows[0] ?? null;
}

// Dates are read the same way the other apps read them. A date that does not exist is left empty.
function day(v) {
  const m = String(v ?? '').match(/^(\d{4})(?:-(\d{2}))?(?:-(\d{2}))?/);
  if (!m) return null;
  const text = `${m[1]}-${m[2] || '01'}-${m[3] || '01'}`;
  const ms = Date.parse(`${text}T00:00:00Z`);
  return Number.isFinite(ms) && new Date(ms).toISOString().startsWith(text) && m[1] !== '0000' ? text : null;
}
function time(v) {
  const d = day(v);
  const t = d && String(v).match(/T([01]\d|2[0-3]):([0-5]\d)(:[0-5]\d)?/);
  return t ? `${d} ${t[0].slice(1)}` : d;
}
const patientOf = (r) => (r.resourceType === 'Patient' ? r.id : r.subject.reference.slice('Patient/'.length)).slice(0, 255);
const coding = (concept) => concept?.coding?.[0] ?? {};
const cut = (v, n = 50) => (typeof v === 'string' ? v.slice(0, n) : null);
const number = (v) => (Number.isFinite(v) ? v : null);

// Resource type -> table and the columns it fills beyond the common ones.
const medication = ['medication', (r) => ({
  medication_code: cut(coding(r.medicationCodeableConcept).code),
  prescribed_date: time(r.effectiveDateTime ?? r.effectivePeriod?.start ?? r.authoredOn),
})];
const TABLES = {
  Patient: ['patient', (r) => ({ gender: cut(r.gender) ?? 'unknown', birth_date: day(r.birthDate), address: r.address?.[0] ?? null })],
  Condition: ['diagnosis', (r) => ({
    code: cut(coding(r.code).code), code_system: cut(coding(r.code).system, 255), onset_date: day(r.onsetDateTime ?? r.recordedDate),
  })],
  Observation: ['observation', (r) => ({
    code: cut(coding(r.code).code), code_system: cut(coding(r.code).system, 255), value: number(r.valueQuantity?.value),
    unit: cut(r.valueQuantity?.unit), effective_date: time(r.effectiveDateTime ?? r.issued),
  })],
  MedicationRequest: medication,
  MedicationStatement: medication,
  Procedure: ['procedure', (r) => ({
    code: cut(coding(r.code).code), performed_date: time(r.performedDateTime ?? r.performedPeriod?.start),
  })],
  Immunization: ['immunization', (r) => ({
    vaccine_code: cut(coding(r.vaccineCode).code), occurrence_date: time(r.occurrenceDateTime),
  })],
  Encounter: ['encounter', (r) => ({
    encounter_type: cut(r.class?.code), start_date: time(r.period?.start), end_date: time(r.period?.end),
  })],
  AllergyIntolerance: ['allergy', (r) => ({
    substance: cut(coding(r.code).display ?? r.code?.text, 255),
    reaction: cut(coding(r.reaction?.[0]?.manifestation?.[0]).display, 255), severity: cut(r.reaction?.[0]?.severity),
  })],
};

// Writes one part to the shared batch tables in one statement. A row already there is left as it is.
async function storeResources(db, batch, resources) {
  await db.query(batchTablesSql(batch.suffix));
  const byTable = new Map();
  for (const r of resources) {
    const [table, fill] = TABLES[r.resourceType];
    const row = {
      fhir_resource_id: r.id, fhir_resource_type: r.resourceType, patient_id: patientOf(r),
      ...fill(r), json_content: r, ingestion_batch_id: batch.name,
    };
    byTable.set(table, [...(byTable.get(table) ?? []), row]);
  }
  if (!byTable.size) return;
  const inserts = [...byTable].map(([table, rows], i) => {
    const name = `fhir_${table}_${batch.suffix}`;
    const columns = Object.keys(rows[0]).join(', ');
    return `i${i} AS (INSERT INTO ${name} (${columns}) SELECT ${columns} FROM jsonb_populate_recordset(NULL::${name}, $${i + 1})
      ON CONFLICT (fhir_resource_id) DO NOTHING)`;
  });
  await db.query(`WITH ${inserts.join(', ')} SELECT 1`, [...byTable.values()].map((rows) => JSON.stringify(rows)));
}

// The batch becomes visible and the uploaded copies are dropped, in one statement.
async function completeBatch(db, id) {
  await db.query(
    `WITH p AS (DELETE FROM upload_part WHERE batch_id = $1), i AS (DELETE FROM upload_id WHERE batch_id = $1)
     UPDATE batch SET state = 'complete', completed_at = now() WHERE id = $1 AND state = 'pending'`, [id]);
}

async function rejectBatch(db, id) {
  await db.query(
    `WITH p AS (DELETE FROM upload_part WHERE batch_id = $1), i AS (DELETE FROM upload_id WHERE batch_id = $1)
     UPDATE batch SET state = 'rejected', completed_at = now() WHERE id = $1 AND state = 'pending'`, [id]);
}

module.exports = { suffixFor, tablesExist, addBatch, addPart, clearUnused, getBatch, readPart, storeResources, completeBatch, rejectBatch };
