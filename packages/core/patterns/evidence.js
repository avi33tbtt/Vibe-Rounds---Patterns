// One evidence run for "A then B" (ND-18, ND-2): outcome states, crude statistics, small counts hidden.
// The result keeps only what may be shown, so it is safe to store. Exact counts under 5 never leave here.
const { maskSmall } = require('../elements/small-cells.js');
const { outcomeOf } = require('./outcome.js');
const { crudeStatistics, statesOf } = require('./statistics.js');

const shown = (n) => maskSmall({ patients: n }).patients; // n, or '<5'

// states: one outcome state per patient (null for no A), so a job can add them up chunk by chunk.
function evidenceFromStates(states, definition) {
  const crude = crudeStatistics(states, definition);
  const names = statesOf(definition);
  const { counts, patientsWithA } = crude;
  const hidden = new Set(patientsWithA < 5 ? names : names.filter((s) => counts[s] < 5));
  // One hidden cell could be worked out from the total, so a second one goes too. "B after A" stays if it can.
  if (hidden.size === 1) {
    const others = names.filter((s) => !hidden.has(s) && s !== 'B after A');
    hidden.add(others.reduce((least, s) => (counts[s] < counts[least] ? s : least)));
  }
  const showShare = !hidden.has('B after A');
  return {
    patientsWithA: shown(patientsWithA),
    counts: Object.fromEntries(names.map((s) => [s, hidden.has(s) ? '<5' : counts[s]])),
    share: showShare ? crude.share : null,
    interval: showShare ? crude.interval : null,
    someHidden: hidden.size > 0,
    limits: crude.limits,
  };
}

// patients: [{ a, b, lastSeen }] as outcomeOf wants them. definition: from definePattern.
function evidenceOf(patients, definition) {
  return evidenceFromStates(patients.map((p) => outcomeOf(p, definition)), definition);
}

module.exports = { evidenceOf, evidenceFromStates };
