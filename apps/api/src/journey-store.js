// Saved patient journeys (ND-59). Callers check that the batch belongs to the signed-in account.
const { createHash } = require('node:crypto');

const hashOf = (plan) => createHash('sha256').update(JSON.stringify([plan.payload, plan.sent])).digest('hex');

// Every ref a section cites.
const refsOf = (sections) => new Set(Object.values(sections).flatMap((section) => Object.values(section).flat())
  .flatMap((item) => [item.ref, ...item.refs ?? [], ...item.forRefs ?? []]).filter(Boolean));

async function saveJourney(db, batch, patient, { provider, model, plan, sections }) {
  const cited = refsOf(sections);
  const events = plan.sent.filter((e) => cited.has(e.ref));
  await db.query(
    `INSERT INTO patient_journey (batch_id, patient_id, provider, model, input_hash, left_out, sections, events)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
     ON CONFLICT (batch_id, patient_id) DO UPDATE SET provider = $3, model = $4, input_hash = $5,
       left_out = $6, sections = $7, events = $8, created_at = now()`,
    [batch, patient, provider, model, hashOf(plan), plan.leftOut, JSON.stringify(sections), JSON.stringify(events)]);
}

const COLUMNS = `patient_id AS patient, provider, model, input_hash AS "inputHash", left_out AS "leftOut",
  created_at AS "createdAt"`;

async function readJourney(db, batch, patient) {
  const { rows } = await db.query(
    `SELECT ${COLUMNS}, sections, events FROM patient_journey WHERE batch_id = $1 AND patient_id = $2`,
    [batch, patient]);
  return rows[0] ?? null;
}

async function listJourneys(db, batch) {
  const { rows } = await db.query(
    `SELECT ${COLUMNS} FROM patient_journey WHERE batch_id = $1 ORDER BY patient_id`, [batch]);
  return rows.map(({ inputHash: _hash, ...row }) => row);
}

async function deleteJourney(db, batch, patient) {
  const { rowCount } = await db.query('DELETE FROM patient_journey WHERE batch_id = $1 AND patient_id = $2',
    [batch, patient]);
  return rowCount === 1;
}

module.exports = { saveJourney, readJourney, listJourneys, deleteJourney, hashOf, refsOf };
