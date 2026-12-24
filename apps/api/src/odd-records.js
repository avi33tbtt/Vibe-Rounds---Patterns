// Records to check because they are unusual together (row P31.2a): rare pairs and the isolation forest. A flag is
// "to check", never an error (ND-63). It names patients, so it is its own owner-only job, not a method run, and it
// gives no score: nothing here rates a patient (ND-65).
const { isolationScores } = require('../../../packages/core/ml/isolation.js');
const { rareCombinations } = require('../../../packages/core/ml/rare.js');
const { readElements, readFirstTimes } = require('./elements.js');

const PER_CHUNK = 200;
const LISTED = 20; // demo values (ND-6)
const APART = 0.6;
const TOP = 0.05; // and among the highest 5%, or a varied batch flags a third of itself

const keyOf = ({ system, code }) => `${system}|${code}`;

// sets: Map(patient -> codes). names: Map(code -> meaning).
function oddRecords(sets, names) {
  const pairs = new Map(rareCombinations(sets).map((r) => [r.patient, r]));
  const scores = isolationScores(sets);
  const highest = [...scores.values()].sort((a, b) => b - a)[Math.ceil(TOP * scores.size) - 1];
  const apart = (id) => scores.get(id) > APART && scores.get(id) >= highest;
  const flagged = [...sets.keys()].filter((id) => pairs.has(id) || apart(id))
    // Both reasons first, then rare pairs, then the forest alone.
    .sort((a, b) => Number(pairs.has(b)) - Number(pairs.has(a)) || scores.get(b) - scores.get(a) || a.localeCompare(b));
  return {
    compared: sets.size,
    flagged: flagged.length,
    records: flagged.slice(0, LISTED).map((patient) => {
      const found = pairs.get(patient);
      return {
        patient,
        apart: apart(patient),
        ...(found && { pair: found.pair.map((c) => names.get(c)), seen: found.seen < 5 ? '<5' : found.seen, expected: Math.round(found.expected) }),
      };
    }),
  };
}

// params: { batch, patients }.
const oddRecordsJob = {
  total: (p) => Math.max(1, Math.ceil(p.patients / PER_CHUNK)),
  chunk: async (index, p, soFar, db) => {
    const state = soFar ?? {
      names: new Map((await readElements(db, p.batch)).filter((e) => e.identified).map((e) => [keyOf(e), e.meaning])),
      sets: new Map(),
    };
    for (const [patient, rows] of await readFirstTimes(db, p.batch, index * PER_CHUNK, PER_CHUNK)) {
      const codes = [...new Set(rows.map(keyOf).filter((k) => state.names.has(k)))];
      if (codes.length) state.sets.set(patient, codes);
    }
    return state;
  },
  result: (state, p) => ({ batch: p.batch, ...oddRecords(state.sets, state.names) }),
};

module.exports = { oddRecords, oddRecordsJob };
