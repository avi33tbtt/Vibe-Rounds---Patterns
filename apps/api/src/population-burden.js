// Disease burden of one batch (row P15.2). params: { batch, patients }.
const { startBurden, addBurden, burdenOf } = require('../../../packages/core/population/burden.js');
const { readElements } = require('./elements.js');
const { splitOf } = require('./population-overview.js');

const PER_CHUNK = 50;
const SMALL = 5;
const keyOf = (system, code) => JSON.stringify([system, code]);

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
      `WITH slice AS (SELECT DISTINCT patient_id FROM element_record WHERE batch_id = $1 ORDER BY patient_id LIMIT $2 OFFSET $3)
       SELECT DISTINCT patient_id AS id, r.system, r.code FROM slice
       LEFT JOIN element_record r USING (patient_id) WHERE r.batch_id = $1`,
      [p.batch, PER_CHUNK, index * PER_CHUNK]);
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
};

module.exports = { populationBurdenJob };
