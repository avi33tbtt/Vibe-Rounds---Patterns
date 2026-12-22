// Compares the patients with one element against those with another (row P18.5). Those with both or neither are
// counted and left out, so the groups never overlap. params: { batch, patients, ids?, a, b, outcome?,
// minFollowUpDays }. Only tallies are kept between chunks, and the stored result is masked (ND-2).
const { isIntervention, DEFAULT_DIAGNOSIS_CLASSES } = require('../../../packages/core/elements/classify.js');
const { flagOf } = require('../../../packages/core/labs/flag.js');
const { startComparison, addToComparison, comparisonOf } = require('../../../packages/core/research/comparison.js');
const { outcomeOf } = require('../../../packages/core/research/outcomes.js');
const { HIGH, LOW } = require('../../../packages/core/population/values.js');
const { readElements } = require('./elements.js');
const { splitOf } = require('./population-overview.js');
const { sliceOf } = require('./population-slice.js');

const PER_CHUNK = 50;
const keyOf = ({ system, code }) => `${system}|${code}`;

// One patient's records as the tables want them. kinds: key -> table. The two group elements are not listed.
function foundIn(records, kinds, skip) {
  const found = { conditions: new Set(), treatments: new Set(), labs: new Map() };
  for (const r of records) {
    const key = keyOf(r);
    const table = kinds[key];
    if (!table || skip.includes(key)) continue;
    if (table !== 'labs') {
      found[table].add(key);
      continue;
    }
    const lab = found.labs.get(key) ?? { key, above: false, below: false };
    const { flag } = flagOf(r.value === null ? NaN : Number(r.value), r.unit, r.flag ?? {});
    lab.above ||= HIGH.includes(flag);
    lab.below ||= LOW.includes(flag);
    found.labs.set(key, lab);
  }
  return { conditions: [...found.conditions], treatments: [...found.treatments], labs: [...found.labs.values()] };
}

function tableFor(element) {
  if (isIntervention(element)) return 'treatments';
  if (element.kind === 'investigation') return 'labs';
  return DEFAULT_DIAGNOSIS_CLASSES.includes(element.class) ? 'conditions' : null;
}

const comparisonJob = {
  total: (p) => Math.max(1, Math.ceil(p.patients / PER_CHUNK)),
  chunk: async (index, p, soFar, db) => {
    const state = soFar ?? { tally: startComparison() };
    if (!soFar) {
      const elements = await readElements(db, p.batch);
      state.kinds = Object.fromEntries(elements.map((e) => [keyOf(e), tableFor(e)]));
      state.names = Object.fromEntries(elements.map((e) => [keyOf(e), { system: e.system, code: e.code, meaning: e.meaning }]));
    }
    const ids = await sliceOf(db, p, index, PER_CHUNK);
    const { rows } = await db.query(
      `SELECT patient_id AS id, system, code, time_start AS start, content->'valueQuantity'->>'value' AS value,
         content->'valueQuantity'->>'unit' AS unit, flag
       FROM element_record WHERE batch_id = $1 AND patient_id = ANY($2) AND code IS NOT NULL`, [p.batch, ids]);
    const records = Map.groupBy(rows, (r) => r.id);
    for (const id of ids) {
      const mine = records.get(id) ?? [];
      const [inA, inB] = [p.a, p.b].map((e) => mine.some((r) => keyOf(r) === keyOf(e)));
      if (inA === inB) {
        addToComparison(state.tally, inA ? 'both' : 'neither');
        continue;
      }
      const outcome = p.outcome && outcomeOf(mine, { index: inA ? p.a : p.b, outcome: p.outcome }, p.minFollowUpDays);
      addToComparison(state.tally, inA ? 'a' : 'b', { ...foundIn(mine, state.kinds, [keyOf(p.a), keyOf(p.b)]), outcome });
    }
    return state;
  },
  result: (state, p) => {
    const made = comparisonOf(state.tally, splitOf, { outcome: !!p.outcome });
    const named = (e) => state.names[keyOf(e)];
    const withNames = (rows) => rows.map(({ key, ...row }) => ({ ...state.names[key], ...row }));
    return {
      batch: p.batch,
      definition: {
        groupA: named(p.a), groupB: named(p.b), ...(p.outcome && { outcome: named(p.outcome), followUpDays: p.minFollowUpDays }),
      },
      ...made,
      ...(made.groups && {
        conditions: withNames(made.conditions), treatments: withNames(made.treatments), labs: withNames(made.labs),
      }),
      limits: ['Crude counts side by side. Nothing is adjusted or tested, and no treatment effect can be read from them.',
        'Patients with both group elements, or neither, are left out.',
        'An element that is not listed is not absent: rows that could give away 1 to 4 patients are left out.'],
    };
  },
};

module.exports = { comparisonJob };
