const { DEFAULT_DIAGNOSIS_CLASSES } = require('../../../packages/core/elements/classify.js');
const { pairTreatments } = require('../../../packages/core/elements/pairs.js');
const { maskSmall, markSmall } = require('../../../packages/core/elements/small-cells.js');
const { readElements, readFirstTimes } = require('./elements.js');

const PER_CHUNK = 50;
const key = (e) => `${e.system}|${e.code}`;
const masked = (pair, field) => ({ [field]: maskSmall({ patients: pair[field] }).patients });
// For the owner who asked (ND-57): the true count, with a small one marked.
const marked = (pair, field) => ({ [field]: pair[field], ...(markSmall({ patients: pair[field] }).small && { [`${field}Small`]: true }) });

// Sorted by code, not by count, so the order says nothing about hidden numbers.
const listOf = (state, p, count) => ({
  batch: p.batch,
  pairs: [...state.pairs].sort(([a], [b]) => a.localeCompare(b))
    .map(([, pair]) => ({ ...pair, ...count(pair, 'followedBy'), ...count(pair, 'startedBefore') })),
});

// Counts patients per diagnosis and treatment, using the same rules as the patient view (rule 10, ND-19).
// params: { batch, patients }. The stored result is already masked (ND-2).
const populationPairsJob = {
  total: (p) => Math.max(1, Math.ceil(p.patients / PER_CHUNK)),
  chunk: async (index, p, soFar, db) => {
    let state = soFar;
    if (index === 0) {
      // Elements with no name are never paired (R5).
      const named = async (options) => (await readElements(db, p.batch, options)).filter((e) => e.identified);
      state = {
        diagnoses: await named({ classes: DEFAULT_DIAGNOSIS_CLASSES, resourceType: 'Condition' }),
        treatments: (await named()).filter((e) => e.kind === 'treatment'),
        pairs: new Map(),
      };
    }
    const byPatient = await readFirstTimes(db, p.batch, index * PER_CHUNK, PER_CHUNK, p.ids);
    for (const rows of byPatient.values()) {
      const mine = (elements, type) => elements.flatMap((e) => {
        const times = rows.filter((r) => key(r) === key(e) && (!type || r.resourceType === type) && r.start)
          .sort((a, b) => a.start.localeCompare(b.start));
        return times.length ? [{ system: e.system, code: e.code, meaning: e.meaning, start: times[0].start }] : [];
      });
      const { linked, notLinked } = pairTreatments(mine(state.diagnoses, 'Condition'), mine(state.treatments));
      const add = ({ diagnosis, treatment }, field) => {
        const id = `${key(diagnosis)} ${key(treatment)}`;
        const name = ({ system, code, meaning }) => ({ system, code, meaning });
        const pair = state.pairs.get(id)
          ?? { diagnosis: name(diagnosis), treatment: name(treatment), followedBy: 0, startedBefore: 0 };
        pair[field] += 1;
        state.pairs.set(id, pair);
      };
      for (const found of linked) add(found, 'followedBy');
      for (const found of notLinked) if (found.relation === 'before') add(found, 'startedBefore');
    }
    return state;
  },
  result: (state, p) => listOf(state, p, masked),
  shown: (state, p) => listOf(state, p, marked), // held in memory only, never stored
};

module.exports = { populationPairsJob };
