const { addPatients, finishCounts, startCounts } = require('../../../packages/core/elements/co-occurrence.js');
const { startTiming, addTiming, finishTiming, addFollowUp, finishFollowUp } = require('../../../packages/core/elements/timing.js');
const { readElements, readFirstTimes } = require('./elements.js');

const PER_CHUNK = 50;
const key = (e) => `${e.system}|${e.code}`;

// What is recorded in the same patients as one element (ND-33). params: { batch, patients, system, code }.
// Elements with no name are left out, as in pairing (R5). The stored result is already masked (ND-2).
const coOccurrenceJob = {
  total: (p) => Math.max(1, Math.ceil(p.patients / PER_CHUNK)),
  chunk: async (index, p, soFar, db) => {
    const state = soFar ?? {
      names: new Map((await readElements(db, p.batch)).filter((e) => e.identified).map((e) => [key(e), e.meaning])),
      counts: startCounts(),
    };
    const byPatient = await readFirstTimes(db, p.batch, index * PER_CHUNK, PER_CHUNK);
    const named = new Map([...byPatient].map(([patient, rows]) => [patient, rows.filter((r) => state.names.has(key(r)))]));
    addPatients(state.counts, named, p);
    return state;
  },
  result: (state, p) => {
    const found = finishCounts(state.counts, p.patients);
    const withName = (e) => ({ ...e, meaning: state.names.get(key(e)) });
    return {
      batch: p.batch,
      element: withName({ system: p.system, code: p.code }),
      ...found,
      elements: found.elements.map(withName),
    };
  },
};

// First time of each element and time kind per patient, for one slice of patients (ND-5).
async function readFirstKindTimes(db, batchId, offset, limit) {
  const { rows } = await db.query(
    `SELECT patient_id, system, code, time_kind AS "timeKind", min(time_start) AS start,
       max(time_start) FILTER (WHERE length(time_start) >= 10) AS last
     FROM element_record
     WHERE batch_id = $1 AND time_kind IS NOT NULL AND patient_id IN (
       SELECT DISTINCT patient_id FROM element_record WHERE batch_id = $1 ORDER BY patient_id LIMIT $2 OFFSET $3)
     GROUP BY patient_id, system, code, time_kind`,
    [batchId, limit, offset]);
  return Map.groupBy(rows, (r) => r.patient_id);
}

// Before and after one element. Same params and masking rules as the co-occurrence job.
const timingJob = {
  total: coOccurrenceJob.total,
  chunk: async (index, p, soFar, db) => {
    const state = soFar ?? {
      names: new Map((await readElements(db, p.batch)).filter((e) => e.identified).map((e) => [key(e), e.meaning])),
      timing: startTiming(),
    };
    const byPatient = await readFirstKindTimes(db, p.batch, index * PER_CHUNK, PER_CHUNK);
    const named = new Map([...byPatient].map(([patient, rows]) => [patient, rows.filter((r) => state.names.has(key(r)))]));
    addTiming(state.timing, named, p);
    // Follow-up counts every record, named or not.
    addFollowUp(state.timing, byPatient, p);
    return state;
  },
  result: (state, p) => {
    const withName = (e) => ({ ...e, meaning: state.names.get(key(e)) });
    return {
      batch: p.batch,
      element: withName({ system: p.system, code: p.code }),
      rows: finishTiming(state.timing).map(withName),
      followUp: finishFollowUp(state.timing),
    };
  },
};

module.exports = { coOccurrenceJob, timingJob };
