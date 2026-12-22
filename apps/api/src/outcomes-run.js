// The outcomes step of a research run (row P18.4). params: { batch, patients, ids, index, system, code,
// minFollowUpDays }. Only tallies are kept between chunks, and the stored result is masked (ND-2).
const { STATES, outcomeOf, startOutcomes, addOutcome, outcomesOf } = require('../../../packages/core/research/outcomes.js');
const { readDemographics, readElements } = require('./elements.js');
const { splitOf } = require('./population-overview.js');
const { sliceOf } = require('./population-slice.js');

const PER_CHUNK = 50;

const outcomesJob = {
  total: (p) => Math.max(1, Math.ceil(p.patients / PER_CHUNK)),
  chunk: async (index, p, soFar, db) => {
    const state = soFar ?? { tally: startOutcomes() };
    if (!soFar) {
      const elements = await readElements(db, p.batch);
      const named = ({ system, code }) => ({
        system, code, meaning: elements.find((e) => e.system === system && e.code === code)?.meaning ?? null,
      });
      state.definition = { index: named(p.index), outcome: named(p), followUpDays: p.minFollowUpDays };
    }
    const ids = await sliceOf(db, p, index, PER_CHUNK);
    const { rows } = await db.query(
      `SELECT patient_id AS id, system, code, time_start AS start FROM element_record
       WHERE batch_id = $1 AND patient_id = ANY($2)`, [p.batch, ids]);
    const records = Map.groupBy(rows, (r) => r.id);
    const people = await readDemographics(db, p.batch, ids);
    for (const id of ids) {
      const found = outcomeOf(records.get(id) ?? [], { index: p.index, outcome: p }, p.minFollowUpDays);
      addOutcome(state.tally, found, people.get(id));
    }
    return state;
  },
  result: (state, p) => {
    const made = outcomesOf(state.tally, splitOf);
    return {
      batch: p.batch, definition: state.definition, ...made,
      ...(made.states && { states: made.states.map((s) => ({ ...s, name: STATES[s.name] })) }),
      limits: ['Only what is recorded: none recorded is not recovery, and not proof it did not happen.',
        'The index day is the first dated record of the index element. Onset, recorded and effective dates are compared by day.',
        'Unadjusted. A later record is not an effect of the earlier one.'],
    };
  },
};

module.exports = { outcomesJob };
