// The population overview (row P12.16): totals, dates, records per patient, age and sex, for one batch.
const { at } = require('../../../packages/core/labs/spread.js');
const { readDemographics, readElements } = require('./elements.js');
const { addAges, agesOf } = require('./population-ages.js');

const { sliceOf } = require('./population-slice.js');

const PER_CHUNK = 50;
const SMALL = 5;

// ND-2: counts under 5 are hidden, and more with them until what is left after the shown ones is 5 or more, so
// that none can be worked out by subtraction.
// forced: names to hide whatever their count. A count of 0 is nobody's data and is left out.
function splitOf(counts, forced = []) {
  const found = Object.entries(counts).filter(([, n]) => n);
  const hidden = new Set(found.filter(([name, n]) => n < SMALL || forced.includes(name)).map(([name]) => name));
  const unsafe = () => hidden.size && (hidden.size < 2
    || found.reduce((sum, [name, n]) => sum + (hidden.has(name) ? n : 0), 0) < SMALL);
  for (const [name] of found.filter(([name]) => !hidden.has(name)).sort((x, y) => x[1] - y[1])) {
    if (!unsafe()) break;
    hidden.add(name);
  }
  return found.map(([name, n]) => ({ name, patients: hidden.has(name) ? null : n }));
}

// tally: { value: patients }. Nearest rank, as elsewhere. Nothing for under 5 patients.
function spreadOf(tally) {
  const values = Object.entries(tally).flatMap(([v, n]) => Array(n).fill(Number(v))).sort((x, y) => x - y);
  if (values.length < SMALL) return null;
  const [q1, median, q3] = [0.25, 0.5, 0.75].map((p) => at(values, p));
  // The youngest and oldest are each one person's own, so the range starts at the 5th from each end.
  const range = values.length >= 2 * SMALL ? [values[SMALL - 1], values.at(-SMALL)] : null;
  return { average: values.reduce((sum, v) => sum + v, 0) / values.length, q1, median, q3, range };
}

function overviewOf(state) {
  const patients = Object.values(state.sex).reduce((sum, n) => sum + n, 0);
  if (patients < SMALL) return { patients: '<5' };
  const ages = Object.values(state.ages).reduce((sum, n) => sum + n, 0);
  const { q1, median, q3, average } = spreadOf(state.perPatient);
  return {
    patients, records: state.records, first: state.first, last: state.last,
    recordsPerPatient: { average, q1, median, q3 },
    age: spreadOf(state.ages), ageKnown: splitOf({ known: ages, unknown: patients - ages }),
    sex: splitOf(state.sex),
  };
}

// The same overview for the owner who asked (ND-57): true counts, those of 1 to 4 marked. Held in memory only.
// Spreads stay as they are: none under 5 patients, and no range under 10.
const MOST_CONDITIONS = 20; // as in the masked view (ND-6)
const mark = (row) => ({ ...row, ...(row.patients > 0 && row.patients < SMALL && { small: true }) });
const openSplit = (counts) => Object.entries(counts).filter(([, n]) => n).map(([name, patients]) => mark({ name, patients }));
const sum = (tally) => Object.values(tally).reduce((total, n) => total + n, 0);

function openOverviewOf(state) {
  const patients = sum(state.sex);
  const ages = sum(state.ages);
  const elements = state.elements ?? [];
  const { bands, sexes } = agesOf(state, elements, openSplit);
  const names = new Map(elements.map((e) => [JSON.stringify([e.system, e.code]), e.meaning]));
  const conditions = Object.entries(state.firsts)
    .sort(([x, a], [y, b]) => sum(b) - sum(a) || x.localeCompare(y)).slice(0, MOST_CONDITIONS)
    .map(([key, counts]) => {
      const [system, code] = JSON.parse(key);
      return mark({ system, code, meaning: names.get(key) ?? null, patients: sum(counts),
        bands: openSplit(Object.fromEntries(bands.map((name) => [name, counts[name] ?? 0]))) });
    });
  return {
    ...mark({ patients }), records: state.records, first: state.first, last: state.last,
    recordsPerPatient: spreadOf(state.perPatient), age: spreadOf(state.ages),
    ageKnown: openSplit({ known: ages, unknown: patients - ages }), sex: openSplit(state.sex),
    byAge: { bands, sexes, conditions },
  };
}

const add = (tally, key) => { tally[key] = (tally[key] ?? 0) + 1; };

// params: { batch, patients }. Only tallies are kept between chunks, and the stored result is masked (ND-2).
const populationOverviewJob = {
  total: (p) => Math.max(1, Math.ceil(p.patients / PER_CHUNK)),
  chunk: async (index, p, soFar, db) => {
    const state = soFar ?? { records: 0, first: null, last: null, perPatient: {}, ages: {}, sex: {}, ageSex: {}, firsts: {} };
    const { rows } = await db.query(
      `SELECT patient_id, count(*)::int AS records,
         LEAST(min(time_start COLLATE "C"), min(time_end COLLATE "C")) AS first,
         GREATEST(max(time_start COLLATE "C"), max(time_end COLLATE "C")) AS last
       FROM element_record WHERE batch_id = $1 AND patient_id = ANY($2) GROUP BY patient_id ORDER BY patient_id`,
      [p.batch, await sliceOf(db, p, index, PER_CHUNK)]);
    const people = await readDemographics(db, p.batch, rows.map((r) => r.patient_id));
    for (const { patient_id: id, records, first, last } of rows) {
      const { sex, age } = people.get(id);
      state.records += records;
      if (first && (!state.first || first < state.first)) state.first = first;
      if (last && (!state.last || last > state.last)) state.last = last;
      add(state.perPatient, records);
      add(state.sex, sex);
      if (age !== null) add(state.ages, age);
    }
    await addAges(state, db, p.batch, people);
    if (index === populationOverviewJob.total(p) - 1) state.elements = await readElements(db, p.batch);
    return state;
  },
  result: (state, p) => {
    const overview = overviewOf(state);
    return {
      batch: p.batch, ...overview,
      ...(overview.patients !== '<5' && { byAge: agesOf(state, state.elements ?? [], splitOf) }),
    };
  },
  shown: (state, p) => ({ batch: p.batch, ...openOverviewOf(state) }),
};

module.exports = { populationOverviewJob, overviewOf, splitOf };
