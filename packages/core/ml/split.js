// Splits that keep the future and the test patients out of training (row P26.3). Splitting by batch is just
// choosing another batch, so it needs no code here.
const { random } = require('./random.js');

// Each patient lands wholly in one side. The same ids and seed give the same split, in any order.
function byPatient(ids, testShare = 0.3, seed = 1) {
  const next = random(seed);
  const mixed = [...ids].sort().map((id) => [next(), id]).sort(([a], [b]) => a - b).map(([, id]) => id);
  const size = Math.round(mixed.length * testShare);
  return { test: mixed.slice(0, size), train: mixed.slice(size) };
}

// For predicting whether target is first recorded on or after the index day, from records before it.
// timelines: as timelines.js gives. Patients with the target already, or with nothing before the day, are left
// out and counted. No record after the day is not a proven absence (ND-17): lastDay lets a method require follow-up.
function atIndex(timelines, index, target) {
  const rows = [];
  const leftOut = { already: 0, noHistory: 0 };
  for (const [patient, steps] of timelines) {
    const before = steps.filter((s) => s.day < index);
    const codes = new Set(before.flatMap((s) => s.codes));
    if (codes.has(target)) leftOut.already += 1;
    else if (!codes.size) leftOut.noHistory += 1;
    else {
      rows.push({
        patient, features: [...codes].sort(), outcome: steps.some((s) => s.day >= index && s.codes.includes(target)),
        lastDay: steps.at(-1).day,
      });
    }
  }
  return { rows, leftOut };
}

module.exports = { byPatient, atIndex };
