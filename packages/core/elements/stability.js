// Does a link hold in halves of the patients, and how few patients carry it (ND-18). The link is the share
// with the second element among patients with the first, minus the share among those without, at any time.
// Splits come from a hash of the patient id, so a rerun gives the same answer. Not proof and not cause.
const { createHash } = require('node:crypto');

const SPLITS = 20;
const LEAST = 40; // Patients needed on each side, so a half has about 20. Demo value (ND-6).
const SMALL = 5;

const keyOf = ({ system, code }) => `${system}|${code}`;
const none = () => [0, 0, 0, 0]; // first+second, first only, second only, neither

const startStability = () => ({ all: none(), halves: Array.from({ length: SPLITS }, none) });

function addStability(state, byPatient, first, second) {
  for (const [patient, rows] of byPatient) {
    const has = (e) => rows.some((r) => keyOf(r) === keyOf(e));
    const cell = (has(first) ? 0 : 2) + (has(second) ? 0 : 1);
    const bits = createHash('sha256').update(String(patient)).digest().readUInt32BE(0);
    state.all[cell] += 1;
    state.halves.forEach((half, i) => { if ((bits >>> i) & 1) half[cell] += 1; });
  }
  return state;
}

const difference = ([a, b, c, d]) => (a + b && c + d ? a / (a + b) - c / (c + d) : null);

// open is for the owner's own screen only (ND-57): small groups are given and marked. The least per side stays,
// as it is about halves large enough to compare, not about hiding.
function finishStability({ all, halves }, open) {
  const [a, b, c, d] = all;
  const fits = all.every((n) => n === 0 || n >= SMALL);
  if (a + b < LEAST || c + d < LEAST || (!open && !fits)) return { ...(open && { open: true }), result: null };
  const whole = difference(all);
  const sign = Math.sign(whole);
  const same = (x) => x !== null && sign !== 0 && Math.sign(x) === sign;
  const pairs = halves.map((half) => [difference(half), difference(all.map((n, i) => n - half[i]))]);
  const values = pairs.flat().filter((x) => x !== null);
  // Patients with both who would have to be left out for the difference to reach zero. Only for a link
  // above the share without the first element.
  const share = c / (c + d);
  const needed = whole > 0 ? Math.ceil((a - share * (a + b)) / (1 - share) - 1e-9) : null;
  const few = needed !== null && needed < SMALL;
  return {
    ...(open && { open: true }),
    result: {
      ...(open && (!fits || few) && { small: true }),
      difference: whole, splits: SPLITS, held: pairs.filter((pair) => pair.every(same)).length,
      low: Math.min(...values), high: Math.max(...values),
      both: a, needed: few && !open ? '<5' : needed,
    },
  };
}

module.exports = { startStability, addStability, finishStability };
