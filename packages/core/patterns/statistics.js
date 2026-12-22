// Crude statistics for "A then B" (ND-30, ND-18): a count, a share and a 95% Wilson interval.
// No p-values, no adjustment, no causal claim. Masking of small counts (ND-2) is done when a run is stored.
const { EXCLUDED } = require('./outcome.js');

const Z = 1.959964; // 95%

const STATES = ['B after A', 'no B recorded', 'B before A', 'same time', 'insufficient follow-up', 'unknown'];

// Wilson score interval for x of n. Stays inside 0 to 1, and still gives a range for 0 of n.
function wilson(x, n) {
  if (!Number.isInteger(n) || n < 1 || !Number.isInteger(x) || x < 0 || x > n) throw new Error('Need 0 <= x <= n and n >= 1');
  const p = x / n;
  const z2 = Z * Z;
  const centre = (p + z2 / (2 * n)) / (1 + z2 / n);
  const half = (Z * Math.sqrt((p * (1 - p)) / n + z2 / (4 * n * n))) / (1 + z2 / n);
  return { low: Math.max(0, centre - half), high: Math.min(1, centre + half) };
}

// What a reader must keep in mind. Shown with every result and never dropped.
const LIMITS = [
  'Crude: not adjusted for age, sex, other conditions or treatments.',
  'An association in these records, not proof that A causes B.',
  'A missing record is not a negative finding; "no B recorded" may mean B happened elsewhere.',
  'Patients with insufficient follow-up or unknown timing are in the total and shown on their own.',
  'Demo rules, not clinically reviewed.',
];

const ABSENT_LIMIT = '"excluded element recorded" counts records only; none recorded is not proof it did not happen.';

// A pattern with absent steps has one more state (ND-49). Others keep the six, so their results do not change.
const statesOf = (definition) => (definition?.absent?.length ? [...STATES, EXCLUDED] : STATES);

// states: one outcome state per patient with A (null for a patient without A is skipped).
function crudeStatistics(states, definition) {
  const names = statesOf(definition);
  const counts = Object.fromEntries(names.map((s) => [s, 0]));
  for (const state of states.filter(Boolean)) {
    if (!(state in counts)) throw new Error(`Unknown outcome state: ${state}`);
    counts[state] += 1;
  }
  const patientsWithA = names.reduce((sum, s) => sum + counts[s], 0);
  const found = counts['B after A'];
  const none = patientsWithA === 0;
  return {
    patientsWithA, counts, share: none ? null : found / patientsWithA,
    interval: none ? null : wilson(found, patientsWithA), limits: names === STATES ? LIMITS : [...LIMITS, ABSENT_LIMIT],
  };
}

module.exports = { crudeStatistics, wilson, statesOf, STATES, LIMITS };
