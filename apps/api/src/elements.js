const { classify } = require('../../../packages/core/elements/classify.js');
const { ageAt, ageBand } = require('../../../packages/core/elements/strata.js');

// Resource type -> its table, where the code is, and [time kind, start, end] choices in order of preference.
const SOURCES = {
  Condition: ['diagnosis', 'code', (r) => [['onset', r.onsetDateTime, r.abatementDateTime], ['recorded', r.recordedDate]]],
  Observation: ['observation', 'code', (r) => [['effective', r.effectiveDateTime], ['recorded', r.issued]]],
  MedicationRequest: ['medication', 'medicationCodeableConcept', (r) => [['recorded', r.authoredOn]]],
  MedicationStatement: ['medication', 'medicationCodeableConcept',
    (r) => [['effective', r.effectiveDateTime ?? r.effectivePeriod?.start, r.effectivePeriod?.end], ['recorded', r.dateAsserted]]],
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
    flag: { interpretation: r.interpretation, referenceRange: r.referenceRange },
  };
}

// The name the source file gave each code (ND-39). A name already loaded is kept.
async function keepNames(db, resources) {
  const names = new Map();
  for (const r of resources) {
    const [, field] = SOURCES[r.resourceType];
    const coding = r[field]?.coding?.find((c) => c.system && c.code);
    const [system, code, display] = [coding?.system, coding?.code, coding?.display]
      .map((v) => (typeof v === 'string' ? v.trim() : ''));
    // Stored under the code exactly as the records hold it.
    if (system && code && display) names.set(JSON.stringify([system, code]), { system: coding.system, code: coding.code, display });
  }
  if (!names.size) return;
  await db.query(
    `INSERT INTO concept (system, code, display)
     SELECT system, code, display FROM jsonb_to_recordset($1) AS c(system text, code text, display text)
     ON CONFLICT (system, code) DO NOTHING`, [JSON.stringify([...names.values()])]);
}

// The reason and encounter links one record states. Only "Type/id" references to types this app keeps.
function linksOf(r, patient) {
  const to = (linkType, value, types) => {
    const [, type, id] = /^([A-Za-z]+)\/([^/]+)$/.exec(value?.reference ?? '') ?? [];
    return types.includes(type) ? [{ link_type: linkType, target_type: type, target_id: id, system: '', code: '' }] : [];
  };
  const list = (value) => (Array.isArray(value) ? value : []);
  const codes = list(r.reasonCode).flatMap((c) => list(c?.coding)).filter((c) => c?.system && c?.code)
    .map((c) => ({ link_type: 'reason', target_type: '', target_id: '', system: c.system, code: c.code }));
  return [
    ...list(r.reasonReference).flatMap((v) => to('reason', v, Object.keys(SOURCES))), ...codes,
    ...to('encounter', r.encounter ?? r.context, ['Encounter']),
  ].map((link) => ({ resource_type: r.resourceType, resource_id: r.id, patient_id: patient, ...link }));
}

// Writes the records of one uploaded part in one statement. Safe to run again.
// Encounters and allergies are not elements. Encounter class and dates are kept in their own table.
async function buildElements(db, batch, resources) {
  const records = resources.filter((r) => Object.hasOwn(SOURCES, r.resourceType))
    .map((r) => toRecord(r, r.subject.reference.replace(/^Patient\//, '')));
  await keepNames(db, resources.filter((r) => Object.hasOwn(SOURCES, r.resourceType)));
  await db.query(
    `INSERT INTO element_record
     SELECT $1, x.* FROM jsonb_to_recordset($2) AS x(resource_type text, resource_id text, patient_id text,
       system text, code text, time_kind text, time_start text, time_end text, content jsonb, flag jsonb)
     ON CONFLICT DO NOTHING`,
    [batch.id, JSON.stringify(records)]);

  const links = resources.filter((r) => Object.hasOwn(SOURCES, r.resourceType))
    .flatMap((r) => linksOf(r, r.subject.reference.replace(/^Patient\//, '')));
  await db.query(
    `INSERT INTO record_link
     SELECT $1, x.* FROM jsonb_to_recordset($2) AS x(resource_type text, resource_id text, patient_id text,
       link_type text, target_type text, target_id text, system text, code text)
     ON CONFLICT DO NOTHING`,
    [batch.id, JSON.stringify(links)]);

  const encounters = resources.filter((r) => r.resourceType === 'Encounter').map((r) => ({
    resource_id: r.id, patient_id: r.subject.reference.replace(/^Patient\//, ''), class: r.class?.code,
    time_start: r.period?.start, time_end: r.period?.end,
  }));
  await db.query(
    `INSERT INTO encounter_record
     SELECT $1, x.* FROM jsonb_to_recordset($2)
       AS x(resource_id text, patient_id text, class text, time_start text, time_end text)
     ON CONFLICT DO NOTHING`,
    [batch.id, JSON.stringify(encounters)]);
}

// The one count source (R4, ND-15; words as in docs/glossary.md). Every count comes from these points.
// A record with no code, time or content is never merged, so its own id is part of its key.
const POINTS = `WITH point AS (
  SELECT patient_id, resource_type, system, code, time_kind, time_start, time_end, content,
    min(flag::text)::jsonb AS flag, count(*) AS copies
  FROM element_record WHERE batch_id = $1 AND ($2::text IS NULL OR patient_id = $2)
  GROUP BY patient_id, resource_type, system, code, time_kind, time_start, time_end, content,
    CASE WHEN code IS NULL OR time_start IS NULL OR content IS NULL THEN resource_id END)`;
const COUNTS = `coalesce(sum(copies), 0)::int AS records, count(*)::int AS "dataPoints",
  count(DISTINCT patient_id)::int AS patients`;

// Totals for a whole batch, or for one patient in it.
async function countBatch(db, batchId, { patient = null } = {}) {
  const { rows } = await db.query(
    `${POINTS} SELECT ${COUNTS},
       count(DISTINCT (system, code)) FILTER (WHERE code IS NOT NULL)::int AS elements FROM point`,
    [batchId, patient]);
  return rows[0];
}

// One page of patients with their counts; total covers the whole batch (R13, R14).
// search: part of a patient id, any case. total then counts the matching patients only.
async function listPatients(db, batchId, { offset = 0, limit = 200, search = '' } = {}) {
  const { rows } = await db.query(
    `${POINTS} SELECT patient_id AS "patientId", coalesce(sum(copies), 0)::int AS records,
       count(*)::int AS "dataPoints",
       count(DISTINCT (system, code)) FILTER (WHERE code IS NOT NULL)::int AS elements
     FROM point WHERE strpos(lower(patient_id), lower($5)) > 0 OR $5 = ''
     GROUP BY patient_id ORDER BY patient_id LIMIT $3 OFFSET $4`,
    [batchId, null, limit, offset, search]);
  const total = search
    ? (await db.query(`SELECT count(DISTINCT patient_id)::int AS total FROM element_record
         WHERE batch_id = $1 AND strpos(lower(patient_id), lower($2)) > 0`, [batchId, search])).rows[0].total
    : (await countBatch(db, batchId)).patients;
  return { total, offset, patients: rows };
}

// One patient's data points, for views that work point by point.
async function readPoints(db, batchId, patient, resourceType = null) {
  const { rows } = await db.query(
    `${POINTS} SELECT resource_type, system, code, time_kind, time_start, time_end, content, flag, copies::int AS copies
     FROM point WHERE $3::text IS NULL OR resource_type = $3
     ORDER BY system, code, time_start NULLS LAST, content::text`,
    [batchId, patient, resourceType]);
  return rows;
}

// First time of each element per patient, for one slice of patients, as Map(patient -> rows).
// With ids, the slice is taken from them instead of the whole batch.
async function readFirstTimes(db, batchId, offset, limit, ids = null) {
  const { rows } = await db.query(
    `SELECT patient_id, resource_type AS "resourceType", system, code, min(time_start) AS start
     FROM element_record
     WHERE batch_id = $1 AND code IS NOT NULL AND patient_id IN (
       SELECT DISTINCT patient_id FROM element_record WHERE batch_id = $1 AND ($4::text[] IS NULL OR patient_id = ANY($4))
       ORDER BY patient_id LIMIT $2 OFFSET $3)
     GROUP BY patient_id, resource_type, system, code`,
    [batchId, limit, offset, ids]);
  return Map.groupBy(rows, (r) => r.patient_id);
}

// The other apps' SNOMED names are used when that table is there. Needs e and c in the query.
async function meaningSql(db) {
  const shared = (await db.query("SELECT to_regclass('snomed_concept') IS NOT NULL AS found")).rows[0].found;
  if (!shared) return 'c.display';
  return `coalesce(c.display, (SELECT max(display) FROM snomed_concept s
    WHERE s.code = e.code AND e.system = 'http://snomed.info/sct'))`;
}

// One name for each code in the person's batches, or in every batch for a reviewer. Names only, no counts.
async function readNames(db, owner, everyone) {
  const meaning = await meaningSql(db);
  const { rows } = await db.query(
    `SELECT e.system, e.code, max(${meaning}) AS meaning
     FROM (SELECT DISTINCT r.system, r.code FROM element_record r JOIN batch b ON b.id = r.batch_id
           WHERE r.code IS NOT NULL AND ($2 OR b.owner = $1)) e
     LEFT JOIN concept c ON c.system = e.system AND c.code = e.code
     GROUP BY e.system, e.code`,
    [owner, everyone]);
  return rows.filter((r) => r.meaning !== null);
}

// The one reader of the meaning layer (ND-13): views and analyses use this, not the fhir_* tables.
// meaning is null when no name is loaded; class and kind come from the rules at read time.
async function readElements(db, batchId, { classes, patient = null, patients = null, resourceType = null } = {}) {
  const meaning = await meaningSql(db);
  const { rows } = await db.query(
    `${POINTS}, chosen AS (
       SELECT * FROM point WHERE code IS NOT NULL AND ($3::text IS NULL OR resource_type = $3)
         AND ($4::text[] IS NULL OR patient_id = ANY($4))),
     element AS (SELECT system, code, ${COUNTS}, array_agg(DISTINCT resource_type) AS types,
       coalesce(bool_or(content ? 'valueQuantity' OR content ? 'valueInteger'), false) AS numeric
       FROM chosen GROUP BY system, code),
     dates AS (
       SELECT system, code, time_kind, min(time_start) AS first, max(time_start) AS last
       FROM chosen WHERE time_start IS NOT NULL GROUP BY system, code, time_kind)
     SELECT e.*, ${meaning} AS meaning,
       (SELECT coalesce(jsonb_agg(jsonb_build_object('timeKind', d.time_kind, 'first', d.first, 'last', d.last)
          ORDER BY d.time_kind), '[]') FROM dates d WHERE d.system = e.system AND d.code = e.code) AS dates
     FROM element e LEFT JOIN concept c ON c.system = e.system AND c.code = e.code
     ORDER BY e.system, e.code`,
    [batchId, patient, resourceType, patients]);
  // identified is false for a code with no name: such an element is never paired (R5).
  const elements = rows.map(({ types, numeric, ...row }) => ({
    ...row, identified: row.meaning !== null,
    ...classify(row.system, row.code, { types, numeric, name: row.meaning }),
  }));
  return classes ? elements.filter((e) => classes.includes(e.class)) : elements;
}

const NOTES = {
  'no code': 'The source gave no code, so these cannot be told apart or paired.',
  'no name': 'No name is loaded for this code, so it is not paired.',
};

// Data with no code or no name, grouped for display (R5). Time kinds stay apart (ND-5).
async function readUnidentified(db, batchId, { patient = null } = {}) {
  const meaning = await meaningSql(db);
  const { rows } = await db.query(
    `${POINTS}, unidentified AS (
       SELECT e.*, CASE WHEN e.code IS NULL THEN 'no code' ELSE 'no name' END AS reason
       FROM point e LEFT JOIN concept c ON c.system = e.system AND c.code = e.code
       WHERE e.code IS NULL OR ${meaning} IS NULL),
     dates AS (
       SELECT resource_type, system, code, reason, time_kind, sum(copies) AS records, count(*) AS points,
         min(time_start) AS first, max(time_start) AS last
       FROM unidentified GROUP BY resource_type, system, code, reason, time_kind),
     total AS (
       SELECT resource_type, system, code, reason, ${COUNTS}
       FROM unidentified GROUP BY resource_type, system, code, reason)
     SELECT t.resource_type AS "resourceType", t.system, t.code, t.reason, t.records, t."dataPoints", t.patients,
       (SELECT jsonb_agg(jsonb_build_object('timeKind', d.time_kind, 'dataPoints', d.points,
          'first', d.first, 'last', d.last) ORDER BY d.time_kind)
        FROM dates d WHERE (d.resource_type, d.reason) = (t.resource_type, t.reason)
          AND d.system IS NOT DISTINCT FROM t.system AND d.code IS NOT DISTINCT FROM t.code) AS dates
     FROM total t ORDER BY t.reason, t.resource_type, t.system, t.code`,
    [batchId, patient]);
  return rows.map((row) => ({ ...row, note: NOTES[row.reason] }));
}

// Sex and birth date from the Patient resources, as Map(patient -> row). A patient with none is not in the map.
// The table suffix is made by the server.
async function readPatientResources(db, batchId, patients) {
  const { rows: [batch] } = await db.query('SELECT name, suffix FROM batch WHERE id = $1', [batchId]);
  const table = `fhir_patient_${batch.suffix}`;
  if (!(await db.query('SELECT to_regclass($1) IS NOT NULL AS found', [table])).rows[0].found) return new Map();
  const { rows } = await db.query(
    `SELECT patient_id, gender AS sex, to_char(birth_date, 'YYYY-MM-DD') AS birth
     FROM ${table} WHERE ingestion_batch_id = $1 AND patient_id = ANY($2)`, [batch.name, patients]);
  return new Map(rows.map((r) => [r.patient_id, r]));
}

// Age and sex of the given patients (ND-13), as Map(patient -> { sex, age, ageBand }). Age is at the patient's
// latest record dated to the day. What is missing is null or 'unknown', never guessed.
async function readDemographics(db, batchId, patients) {
  const found = await readPatientResources(db, batchId, patients);
  const { rows } = await db.query(
    `SELECT patient_id, GREATEST(
       max(time_start COLLATE "C") FILTER (WHERE length(time_start) >= 10),
       max(time_end COLLATE "C") FILTER (WHERE length(time_end) >= 10)) AS latest
     FROM element_record WHERE batch_id = $1 AND patient_id = ANY($2) GROUP BY patient_id`, [batchId, patients]);
  const latest = new Map(rows.map((r) => [r.patient_id, r.latest]));
  return new Map(patients.map((id) => {
    const { sex, birth } = found.get(id) ?? {};
    const known = String(sex ?? '').toLowerCase();
    return [id, {
      sex: ['female', 'male', 'other'].includes(known) ? known : 'unknown',
      age: ageAt(birth, latest.get(id)), ageBand: ageBand(birth, latest.get(id)),
    }];
  }));
}

module.exports = {
  readNames,
  buildElements, countBatch, listPatients, readDemographics, readElements, readFirstTimes, readPatientResources,
  readPoints, readUnidentified,
};
