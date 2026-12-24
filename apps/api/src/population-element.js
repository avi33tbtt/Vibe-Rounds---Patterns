// One element across a batch (rows P12.18a and b): who has it, their age and sex, what else is recorded for
// them, in which years it was recorded, its values and the treatments recorded for them.
const { isIntervention } = require('../../../packages/core/elements/classify.js');
const { goesWith } = require('../../../packages/core/population/goes-with.js');
const { startValues, addValues, finishValues } = require('../../../packages/core/population/values.js');
const { readDemographics, readElements } = require('./elements.js');
const { readFound } = require('./population-groups.js');
const { splitOf } = require('./population-overview.js');

const { sliceOf } = require('./population-slice.js');

const PER_CHUNK = 50;
const SMALL = 5;
const MOST = 20; // elements listed, a demo value (ND-6)

const add = (tally, key) => { tally[key] = (tally[key] ?? 0) + 1; };
const keyOf = ({ system, code }) => `${system}|${code}`;
const total = (p) => Math.max(1, Math.ceil(p.patients / PER_CHUNK));

// The patients of this slice who have the element, as Map(patient -> set of years it is recorded in).
async function readYears(db, p, ids) {
  const { rows } = await db.query(
    `SELECT DISTINCT patient_id AS id,
       CASE WHEN length(time_start) >= 4 THEN left(time_start, 4) ELSE 'unknown' END AS year
     FROM element_record WHERE batch_id = $1 AND patient_id = ANY($2) AND system = $3 AND code = $4`,
    [p.batch, ids, p.system, p.code]);
  return new Map([...Map.groupBy(rows, (r) => r.id)].map(([id, mine]) => [id, mine.map((r) => r.year)]));
}

// Numeric results of the element for these patients, as Map(patient -> rows).
async function readValues(db, p, ids) {
  const { rows } = await db.query(
    `SELECT DISTINCT patient_id AS id, resource_id, (content->'valueQuantity'->>'value')::float8 AS value,
       content->'valueQuantity'->>'unit' AS unit, flag
     FROM element_record
     WHERE batch_id = $1 AND patient_id = ANY($2) AND system = $3 AND code = $4
       AND resource_type = 'Observation' AND content->'valueQuantity'->>'value' IS NOT NULL`,
    [p.batch, ids, p.system, p.code]);
  return Map.groupBy(rows, (r) => r.id);
}

// Tallies who has each treatment or procedure, over every patient, and how many of them have the element.
async function addTreatments(state, db, batch, ids, have) {
  const { rows } = await db.query(
    `SELECT DISTINCT r.patient_id AS id, r.system, r.code
     FROM element_record r JOIN jsonb_to_recordset($3) AS t(system text, code text)
       ON t.system = r.system AND t.code = r.code
     WHERE r.batch_id = $1 AND r.patient_id = ANY($2)`, [batch, ids, JSON.stringify(state.interventions)]);
  for (const { id, system, code } of rows) {
    const row = state.treatments[keyOf({ system, code })] ??= { system, code, patients: 0, both: 0 };
    row.patients += 1;
    if (have.has(id)) row.both += 1;
  }
}

// ND-2. A year is hidden when it, or those without it, number 1 to 4, and more with it as for any split.
function yearsOf(counts, patients) {
  const forced = Object.keys(counts).filter((y) => patients - counts[y] > 0 && patients - counts[y] < SMALL);
  return splitOf(counts, forced).sort((a, b) => a.name.localeCompare(b.name));
}

function resultOf(state, p) {
  const element = { system: p.system, code: p.code, meaning: state.meaning };
  // ND-2: with fewer than 5, nothing else is said about them.
  if (state.chosen < SMALL) return { batch: p.batch, element, patients: '<5' };
  const listed = goesWith(p.patients, state.chosen, Object.values(state.found)).slice(0, MOST);
  const named = new Map(state.names);
  return {
    batch: p.batch, element, patients: state.chosen,
    age: splitOf(state.age), sex: splitOf(state.sex),
    goesWith: listed.map((e) => ({ ...e, meaning: named.get(keyOf(e)) ?? null, kind: state.found[keyOf(e)].kind })),
    years: yearsOf(state.years, state.chosen),
    values: finishValues(state.values, state.chosen),
    treatments: goesWith(p.patients, state.chosen,
      Object.values(state.treatments).filter((t) => keyOf(t) !== keyOf(p))).slice(0, MOST)
      .map((t) => ({ ...t, meaning: named.get(keyOf(t)) ?? null })),
  };
}

// The same detail for the owner who asked (ND-57): true counts, those of 1 to 4 marked. Held in memory only.
// Spreads of units with fewer than 20 patients stay hidden.
const mark = (row, n = row.patients) => ({ ...row, ...(n > 0 && n < SMALL && { small: true }) });
const openSplit = (counts) => Object.entries(counts).filter(([, n]) => n).map(([name, patients]) => mark({ name, patients }));

function shownOf(state, p) {
  const element = { system: p.system, code: p.code, meaning: state.meaning };
  const named = new Map(state.names);
  const also = (found) => Object.values(found).filter((e) => e.both && keyOf(e) !== keyOf(p))
    .map(({ system, code, kind, patients, both }) => mark({
      system, code, ...(kind && { kind }), meaning: named.get(keyOf({ system, code })) ?? null,
      patients: both, share: both / state.chosen, baseRate: patients / p.patients,
    }))
    .sort((a, b) => b.patients - a.patients || keyOf(a).localeCompare(keyOf(b))).slice(0, MOST);
  const values = finishValues(state.values, state.chosen);
  const { judged, above, below } = state.values;
  const share = (n) => mark({ patients: n, share: n / judged });
  return {
    batch: p.batch, element, ...mark({ patients: state.chosen }),
    age: openSplit(state.age), sex: openSplit(state.sex), goesWith: also(state.found),
    years: openSplit(state.years).sort((a, b) => a.name.localeCompare(b.name)),
    values: {
      ...values,
      units: values.units.map((u) => mark({ ...u, patients: state.values.units[u.unit ?? ''].length })),
      range: judged ? { ...mark({ judged }, judged), above: share(above), below: share(below) } : null,
    },
    treatments: also(state.treatments),
  };
}

// params: { batch, patients, system, code }. Only tallies are kept between chunks; the result is masked (ND-2).
const populationElementJob = {
  total,
  chunk: async (index, p, soFar, db) => {
    const state = soFar ?? {
      chosen: 0, age: {}, sex: {}, years: {}, found: {}, values: startValues(), treatments: {},
    };
    if (!soFar) {
      // Names and which elements are treatments come from the one meaning layer (ND-13, ND-14).
      const elements = await readElements(db, p.batch);
      state.names = elements.map((e) => [keyOf(e), e.meaning]);
      state.interventions = elements.filter(isIntervention).map(({ system, code }) => ({ system, code }));
      state.meaning = elements.find((e) => keyOf(e) === keyOf(p))?.meaning ?? null;
    }
    const ids = await sliceOf(db, p, index, PER_CHUNK);
    const years = await readYears(db, p, ids);
    const people = await readDemographics(db, p.batch, [...years.keys()]);
    for (const [id, mine] of years) {
      state.chosen += 1;
      add(state.age, people.get(id).ageBand);
      add(state.sex, people.get(id).sex);
      for (const year of mine) add(state.years, year);
    }
    // Every patient counts towards the base rate, with the element or not.
    for (const { id, system, code, kind } of await readFound(db, p.batch, ids)) {
      if (system === p.system && code === p.code) continue;
      const row = state.found[`${system}|${code}`] ??= { system, code, kind, patients: 0, both: 0 };
      row.patients += 1;
      if (years.has(id)) row.both += 1;
    }
    addValues(state.values, await readValues(db, p, [...years.keys()]));
    await addTreatments(state, db, p.batch, ids, years);
    return state;
  },
  result: resultOf,
  shown: shownOf,
};

module.exports = { populationElementJob };
