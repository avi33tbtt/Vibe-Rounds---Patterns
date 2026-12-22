// Counts by year, sex and age band for one element (row P18.9). params: { batch, patients, ids?, system, code }.
// Only tallies are kept between chunks, and the stored result is masked (ND-2).
const { startPeriods, addPeriods, periodsOf } = require('../../../packages/core/research/surveillance.js');
const { readDemographics, readElements } = require('./elements.js');
const { splitOf } = require('./population-overview.js');
const { sliceOf } = require('./population-slice.js');

const PER_CHUNK = 50;

const surveillanceJob = {
  total: (p) => Math.max(1, Math.ceil(p.patients / PER_CHUNK)),
  chunk: async (index, p, soFar, db) => {
    const state = soFar ?? { years: startPeriods(), kinds: [] };
    if (!soFar) {
      const found = (await readElements(db, p.batch)).find((e) => e.system === p.system && e.code === p.code);
      state.element = { system: p.system, code: p.code, meaning: found?.meaning ?? null };
    }
    const ids = await sliceOf(db, p, index, PER_CHUNK);
    const { rows } = await db.query(
      `SELECT patient_id AS id, system, code, time_kind AS kind, left(time_start, 4) AS year FROM element_record
       WHERE batch_id = $1 AND patient_id = ANY($2) AND length(time_start) >= 4`, [p.batch, ids]);
    const records = Map.groupBy(rows, (r) => r.id);
    const people = await readDemographics(db, p.batch, ids);
    for (const id of ids) {
      const mine = records.get(id) ?? [];
      const hits = mine.filter((r) => r.system === p.system && r.code === p.code);
      state.kinds = [...new Set([...state.kinds, ...hits.map((r) => r.kind)])].sort();
      addPeriods(state.years, new Set(mine.map((r) => r.year)), new Set(hits.map((r) => r.year)), people.get(id));
    }
    return state;
  },
  result: (state, p) => ({
    batch: p.batch, element: state.element, dateKinds: state.kinds, ...periodsOf(state.years, splitOf),
    limits: ['One batch is not a population. A rise or fall may be a change in what was recorded.',
      'The year is that of the record’s date; the date kinds used are listed. Records with no date are not counted.',
      'Age band is at the patient’s latest record, not in that year. No test is run and no outbreak is flagged.'],
  }),
};

module.exports = { surveillanceJob };
