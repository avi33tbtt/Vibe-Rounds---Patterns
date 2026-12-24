// Disease burden of one batch (row P15.2). params: { batch, patients }.
const { startBurden, addBurden, burdenOf, SIZES } = require('../../../packages/core/population/burden.js');
const { readElements } = require('./elements.js');
const { splitOf } = require('./population-overview.js');

const { sliceOf } = require('./population-slice.js');

const PER_CHUNK = 50;
const SMALL = 5;
const keyOf = (system, code) => JSON.stringify([system, code]);

const MOST = 15; // combinations listed, as in the masked view (ND-6)

// The same burden for the owner who asked (ND-57): true counts, those of 1 to 4 marked. Held in memory only.
function openBurdenOf({ sizes, sets, names }) {
  const mark = (row) => ({ ...row, ...(row.patients > 0 && row.patients < SMALL && { small: true }) });
  return {
    perPatient: SIZES.map((name) => mark({ name, patients: sizes[name] ?? 0 })).filter((row) => row.patients),
    combinations: Object.entries(sets).sort(([x, m], [y, n]) => n - m || x.localeCompare(y)).slice(0, MOST)
      .map(([set, patients]) => mark({ elements: JSON.parse(set).map((key) => names[key]), patients })),
  };
}

// Only tallies are kept between chunks, and the stored result is masked (ND-2).
const populationBurdenJob = {
  total: (p) => Math.max(1, Math.ceil(p.patients / PER_CHUNK)),
  chunk: async (index, p, soFar, db) => {
    const state = soFar ?? {
      ...startBurden(),
      // Which codes are clinical conditions comes from the one meaning layer (ND-13, ND-14).
      names: Object.fromEntries((await readElements(db, p.batch)).filter((e) => e.class === 'clinical condition')
        .map((e) => [keyOf(e.system, e.code), { system: e.system, code: e.code, meaning: e.meaning }])),
    };
    const { rows } = await db.query(
      'SELECT DISTINCT patient_id AS id, system, code FROM element_record WHERE batch_id = $1 AND patient_id = ANY($2)',
      [p.batch, await sliceOf(db, p, index, PER_CHUNK)]);
    for (const mine of Map.groupBy(rows, (r) => r.id).values()) {
      addBurden(state, mine.map((r) => keyOf(r.system, r.code)).filter((key) => Object.hasOwn(state.names, key)));
    }
    return state;
  },
  result: (state, p) => {
    if (p.patients < SMALL) return { batch: p.batch, perPatient: null, combinations: [] };
    const { perPatient, combinations } = burdenOf(state, splitOf);
    return {
      batch: p.batch, perPatient,
      combinations: combinations.map(({ keys, patients }) => ({ elements: keys.map((key) => state.names[key]), patients })),
    };
  },
  shown: (state, p) => ({ batch: p.batch, ...openBurdenOf(state) }),
};

module.exports = { populationBurdenJob };
