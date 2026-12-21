const { addPatients, finishCounts, startCounts } = require('../../../packages/core/elements/co-occurrence.js');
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

module.exports = { coOccurrenceJob };
