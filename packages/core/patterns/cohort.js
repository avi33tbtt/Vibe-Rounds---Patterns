// Synthetic cohorts with a known truth (ND-26). Invented to test the machinery, not clinical content.
// Same seed, same cohort. Drawn patients are followed to the end of the history; shortFollowUp and undated
// add patients after them whose state is known: "insufficient follow-up" and "unknown".
const DAY = 86400000;
const START = Date.UTC(2018, 0, 1);
const SPAN = 1095; // days of history
const WINDOW = 90; // the ND-30 demo window, in days

// shareHigh: share of patients in the "high" stratum. pA, pB: chance of A and of a background B, per stratum.
// pBAfterA: chance that an A is followed by a B on days 1 to 90 (the planted effect), or null.
const SCENARIOS = {
  planted: { shareHigh: 0.5, pA: { low: 0.4, high: 0.4 }, pB: { low: 0.1, high: 0.1 }, pBAfterA: 0.6 },
  null: { shareHigh: 0.5, pA: { low: 0.4, high: 0.4 }, pB: { low: 0.1, high: 0.1 }, pBAfterA: null },
  // The stratum drives both A and B. Inside a stratum A changes nothing.
  confounded: { shareHigh: 0.5, pA: { low: 0.1, high: 0.7 }, pB: { low: 0.05, high: 0.5 }, pBAfterA: null },
};

function prng(seed) { // mulberry32
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const iso = (day) => new Date(START + day * DAY).toISOString().slice(0, 10);

// The share of A patients who should show "B after A", worked out from the rules above.
function expected(rule) {
  const background = (stratum) => (rule.pB[stratum] * WINDOW) / SPAN; // a background B lands in the window
  const share = (stratum) => (rule.pBAfterA === null
    ? background(stratum) : rule.pBAfterA + (1 - rule.pBAfterA) * background(stratum));
  const weight = { high: rule.shareHigh * rule.pA.high, low: (1 - rule.shareHigh) * rule.pA.low };
  const crude = (weight.high * share('high') + weight.low * share('low')) / (weight.high + weight.low);
  // With no effect of A on B, every patient would show this share.
  const noEffect = rule.shareHigh * background('high') + (1 - rule.shareHigh) * background('low');
  return { high: share('high'), low: share('low'), crude, noEffect };
}

// Returns { scenario, truth, patients }. A patient is { id, stratum, a, b, lastSeen }, ready for outcomeOf.
function generateCohort({ scenario, patients = 400, seed = 1, shortFollowUp = 0, undated = 0 } = {}) {
  const rule = SCENARIOS[scenario];
  if (!rule) throw new Error(`scenario must be one of ${Object.keys(SCENARIOS).join(', ')}`);
  if (!Number.isInteger(patients) || patients < 1 || patients > 100000) throw new Error('patients must be 1 to 100000');
  const next = prng(seed);
  const list = [];
  for (let i = 1; i <= patients; i += 1) {
    const stratum = next() < rule.shareHigh ? 'high' : 'low';
    const hasA = next() < rule.pA[stratum];
    const aDay = Math.floor(next() * (SPAN - WINDOW)); // late enough that 90 days always fit
    const b = [];
    if (hasA && rule.pBAfterA !== null && next() < rule.pBAfterA) b.push(iso(aDay + 1 + Math.floor(next() * WINDOW)));
    else if (next() < rule.pB[stratum]) b.push(iso(Math.floor(next() * SPAN)));
    list.push({
      id: `COH-${String(i).padStart(5, '0')}`, stratum, a: hasA ? [iso(aDay)] : [], b, lastSeen: iso(SPAN - 1),
    });
  }
  const add = (a, lastSeen) => list.push({
    id: `COH-${String(list.length + 1).padStart(5, '0')}`, stratum: 'low', a: [a], b: [], lastSeen,
  });
  for (let i = 0; i < shortFollowUp; i += 1) add(iso(100), iso(130)); // only 30 days of data after A
  for (let i = 0; i < undated; i += 1) add('', iso(SPAN - 1)); // A with no date written down
  return { scenario, truth: { ...rule, expected: expected(rule), added: { shortFollowUp, undated } }, patients: list };
}

module.exports = { generateCohort, SCENARIOS, WINDOW };
