// Investigation order and treatment transitions across patients (row P18.7). params: { batch, patients, ids? }.
// Only tallies are kept between chunks, and the stored result is masked (ND-2).
const { isIntervention } = require('../../../packages/core/elements/classify.js');
const { startCarePaths, addCarePath, carePathsOf } = require('../../../packages/core/research/care-path.js');
const { readElements } = require('./elements.js');
const { splitOf } = require('./population-overview.js');
const { sliceOf } = require('./population-slice.js');

const PER_CHUNK = 50;
const keyOf = ({ system, code }) => `${system}|${code}`;
const trackFor = (e) => (isIntervention(e) ? 'treatments' : e.kind === 'investigation' ? 'investigations' : null);

const carePathJob = {
  total: (p) => Math.max(1, Math.ceil(p.patients / PER_CHUNK)),
  chunk: async (index, p, soFar, db) => {
    const state = soFar ?? { tally: startCarePaths() };
    if (!soFar) {
      const elements = await readElements(db, p.batch);
      state.tracks = Object.fromEntries(elements.map((e) => [keyOf(e), trackFor(e)]));
      state.names = Object.fromEntries(elements.map((e) => [keyOf(e), { system: e.system, code: e.code, meaning: e.meaning }]));
    }
    const ids = await sliceOf(db, p, index, PER_CHUNK);
    const { rows } = await db.query(
      `SELECT patient_id AS id, system, code, time_kind AS "timeKind", time_start AS start FROM element_record
       WHERE batch_id = $1 AND patient_id = ANY($2) AND code IS NOT NULL`, [p.batch, ids]);
    for (const mine of Map.groupBy(rows, (r) => r.id).values()) {
      const records = mine.map((r) => ({ ...r, key: keyOf(r) }));
      const of = (track) => records.filter((r) => state.tracks[r.key] === track);
      addCarePath(state.tally, { investigations: of('investigations'), treatments: of('treatments') });
    }
    return state;
  },
  result: (state, p) => {
    const made = carePathsOf(state.tally, splitOf);
    const named = (rows) => rows.map(({ steps, patients }) => (
      { steps: steps.map(({ key, kind }) => ({ ...state.names[key], kind })), patients }));
    for (const track of Object.values(made)) {
      if (track.first) Object.assign(track, { first: named(track.first), transitions: named(track.transitions) });
    }
    return {
      batch: p.batch, ...made,
      limits: ['Recorded order only. It is not the reason for a decision, and a later record is not caused by the earlier one.',
        'Each test or treatment counts from its first dated record. Same day is one step, so no order is given within it.',
        'A row is left out when it could give away 1 to 4 patients. Not listed is not absent.'],
    };
  },
};

module.exports = { carePathJob };
