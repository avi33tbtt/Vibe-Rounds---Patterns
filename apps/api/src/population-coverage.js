// Data coverage of one batch (row P15.6): patients with no diagnoses, labs or dates, so a gap is not read as
// absence (ND-17). Patients with no record at all are read from the Patient resources. params: { batch, patients }.
const PER_CHUNK = 50;
const SMALL = 5;

// Everyone in the batch: with a record, or only a Patient resource. The table suffix is made by the server.
async function everyone(db, batchId) {
  const { rows: [batch] } = await db.query('SELECT name, suffix FROM batch WHERE id = $1', [batchId]);
  const table = `fhir_patient_${batch.suffix}`;
  const made = (await db.query('SELECT to_regclass($1) IS NOT NULL AS found', [table])).rows[0].found;
  return {
    sql: `SELECT DISTINCT patient_id FROM element_record WHERE batch_id = $1${made
      ? ` UNION SELECT patient_id FROM ${table} WHERE ingestion_batch_id = $2` : ' AND $2::text IS NOT NULL'}`,
    values: [batchId, batch.name],
  };
}

// With list true, the patient ids themselves.
async function countEveryone(db, batchId, list = false) {
  const { sql, values } = await everyone(db, batchId);
  if (list) return (await db.query(`SELECT patient_id AS id FROM (${sql}) AS all_patients ORDER BY 1`, values)).rows.map((r) => r.id);
  return (await db.query(`SELECT count(*)::int AS n FROM (${sql}) AS all_patients`, values)).rows[0].n;
}

// ND-2: a count, and what is left of the whole after it, must each be 0 or 5 or more.
const safe = (n, of) => ((n === 0 || n >= SMALL) && (of - n === 0 || of - n >= SMALL) ? n : null);

function coverageOf({ all, none, diagnoses, labs, dates }) {
  if (all < SMALL) return { patients: '<5', gaps: [] };
  // Where 1 to 4 have no record at all, the total with them would give their number beside the other views.
  const hidden = none > 0 && none < SMALL;
  const patients = hidden ? all - none : all;
  const gap = (name, n) => ({ name, patients: safe(hidden ? n - none : n, patients) });
  return {
    patients,
    gaps: [
      { name: 'No record of any kind', patients: hidden ? null : safe(none, patients) },
      gap('No diagnosis recorded', diagnoses), gap('No numeric lab or observation result', labs),
      gap('No record with a date', dates),
    ],
  };
}

// The same gaps for the owner who asked (ND-57): true counts, those of 1 to 4 marked. Held in memory only.
function openCoverageOf({ all, none, diagnoses, labs, dates }) {
  const mark = (row) => ({ ...row, ...(row.patients > 0 && row.patients < SMALL && { small: true }) });
  return mark({
    patients: all,
    gaps: [['No record of any kind', none], ['No diagnosis recorded', diagnoses],
      ['No numeric lab or observation result', labs], ['No record with a date', dates]]
      .map(([name, patients]) => mark({ name, patients })),
  });
}

const populationCoverageJob = {
  total: (p) => Math.max(1, Math.ceil(p.patients / PER_CHUNK)),
  chunk: async (index, p, soFar, db) => {
    const state = soFar ?? { all: 0, none: 0, diagnoses: 0, labs: 0, dates: 0 };
    const { sql, values } = p.ids
      ? { sql: 'SELECT unnest($2::text[]) AS patient_id', values: [p.batch, p.ids] } : await everyone(db, p.batch);
    const { rows } = await db.query(
      `WITH slice AS (SELECT patient_id FROM (${sql}) AS all_patients ORDER BY patient_id LIMIT $3 OFFSET $4)
       SELECT count(r.patient_id) = 0 AS none,
         coalesce(bool_or(r.resource_type = 'Condition'), false) AS diagnosis,
         coalesce(bool_or(r.resource_type = 'Observation' AND r.content->'valueQuantity'->>'value' IS NOT NULL), false) AS lab,
         coalesce(bool_or(r.time_start IS NOT NULL), false) AS dated
       FROM slice s LEFT JOIN element_record r ON r.patient_id = s.patient_id AND r.batch_id = $1
       GROUP BY s.patient_id`, [...values, PER_CHUNK, index * PER_CHUNK]);
    for (const row of rows) {
      state.all += 1;
      if (row.none) state.none += 1;
      if (!row.diagnosis) state.diagnoses += 1;
      if (!row.lab) state.labs += 1;
      if (!row.dated) state.dates += 1;
    }
    return state;
  },
  result: (state, p) => ({ batch: p.batch, ...coverageOf(state) }),
  shown: (state, p) => ({ batch: p.batch, ...openCoverageOf(state) }),
};

module.exports = { populationCoverageJob, countEveryone, coverageOf };
