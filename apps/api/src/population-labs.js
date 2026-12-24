// The lab summary of one batch (row P15.4). params: { batch, patients }.
const { addLabs, labsOf } = require('../../../packages/core/population/lab-summary.js');
const { readElements } = require('./elements.js');
const { splitOf } = require('./population-overview.js');

const { sliceOf } = require('./population-slice.js');
const { TRENDS } = require('../../../packages/core/similar/labs.js');

const SMALL = 5;
const mark = (row, n = row.patients) => ({ ...row, ...(n > 0 && n < SMALL && { small: true }) });

// The same tests for the owner who asked (ND-57): every test, true counts, those of 1 to 4 marked. Held in memory only.
function openLabsOf(state) {
  const names = new Map(state.names);
  return Object.entries(state.tests).sort(([x, a], [y, b]) => b.patients - a.patients || x.localeCompare(y))
    .map(([key, { patients, judged, above, below, trends }]) => {
      const [system, code, unit] = JSON.parse(key);
      const share = (n) => mark({ patients: n, share: n / judged });
      return mark({
        system, code, unit, meaning: names.get(JSON.stringify([system, code])) ?? null, patients,
        range: judged ? { ...mark({ judged }, judged), above: share(above), below: share(below) } : null,
        trends: [...TRENDS, 'too few dated results'].filter((t) => trends[t]).map((t) => mark({ name: t, patients: trends[t] })),
      });
    });
}

const PER_CHUNK = 50;

async function readResults(db, batch, ids) {
  const { rows } = await db.query(
    `SELECT DISTINCT patient_id AS id, system, code, time_start AS time, time_kind AS "timeKind",
       (content->'valueQuantity'->>'value')::float8 AS value, content->'valueQuantity'->>'unit' AS unit, flag
     FROM element_record
     WHERE batch_id = $1 AND patient_id = ANY($2) AND resource_type = 'Observation' AND code IS NOT NULL
       AND content->'valueQuantity'->>'value' IS NOT NULL`, [batch, ids]);
  return Map.groupBy(rows, (r) => r.id);
}

// Only tallies are kept between chunks, and the stored result is masked (ND-2).
const populationLabsJob = {
  shown: (state, p) => ({ batch: p.batch, tests: openLabsOf(state) }),
  total: (p) => Math.max(1, Math.ceil(p.patients / PER_CHUNK)),
  chunk: async (index, p, soFar, db) => {
    const state = soFar ?? { tests: {} };
    const ids = await sliceOf(db, p, index, PER_CHUNK);
    for (const mine of (await readResults(db, p.batch, ids)).values()) addLabs(state.tests, mine);
    if (index === populationLabsJob.total(p) - 1) {
      state.names = (await readElements(db, p.batch)).map((e) => [JSON.stringify([e.system, e.code]), e.meaning]);
    }
    return state;
  },
  result: (state, p) => {
    const names = new Map(state.names);
    return {
      batch: p.batch,
      tests: labsOf(state.tests, splitOf).map((t) => ({ ...t, meaning: names.get(JSON.stringify([t.system, t.code])) ?? null })),
    };
  },
};

module.exports = { populationLabsJob };
