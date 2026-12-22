// Finds the most frequent chains in a batch as a job (row P14.6). params: { windowDays, batch, patients }.
const discover = require('../../../packages/core/patterns/discover.js');
const { patternEvidenceJob, readRecords, PER_CHUNK } = require('./pattern-evidence.js');
const { readElements } = require('./elements.js');

const { startDiscovery, addPatient, endLevel, chainsOf, MOST_LENGTH, MOST_ELEMENTS, BEAM, MOST_SHOWN } = discover;
const keyOf = (system, code) => JSON.stringify([system, code]);

// Every patient is read once for each chain length. Only tallies are kept, never a patient's times.
const patternDiscoverJob = {
  total: (p) => MOST_LENGTH * patternEvidenceJob.total(p),
  chunk: async (index, p, soFar, db) => {
    const state = soFar ?? {
      ...startDiscovery(),
      // Lab and other measured results are left out: nearly everyone has them, so they would fill the list.
      names: Object.fromEntries((await readElements(db, p.batch)).filter((e) => e.kind !== 'investigation')
        .map((e) => [keyOf(e.system, e.code), { system: e.system, code: e.code, meaning: e.meaning }])),
    };
    const parts = patternEvidenceJob.total(p);
    const { rows } = await db.query(
      'SELECT DISTINCT patient_id FROM element_record WHERE batch_id = $1 ORDER BY patient_id LIMIT $2 OFFSET $3',
      [p.batch, PER_CHUNK, (index % parts) * PER_CHUNK]);
    for (const records of (await readRecords(db, p.batch, rows.map((r) => r.patient_id))).values()) {
      const known = Object.fromEntries(Object.entries(records).filter(([key]) => Object.hasOwn(state.names, key)));
      addPatient(state, known, p);
    }
    if (index % parts === parts - 1) endLevel(state);
    return state;
  },
  result: (state, p) => ({
    batch: p.batch, windowDays: p.windowDays,
    chains: chainsOf(state).map(({ keys, patients }) => ({ steps: keys.map((key) => state.names[key]), patients })),
    limits: [
      `Each step is within ${p.windowDays} days of the one before, counted as a saved pattern would count it.`,
      `Chains of 2 to ${MOST_LENGTH} steps, at most ${MOST_SHOWN} of each length, with no element twice. They are built `
        + `from the ${MOST_ELEMENTS} most frequent elements, and longer ones from the ${BEAM} most frequent shorter ones.`,
      'Lab results and other measurements are left out.',
      'A frequent chain is not a finding: order in these records is not proof of cause.',
    ],
  }),
};

module.exports = { patternDiscoverJob };
