// The labs of a similar group (row P13.8): spread per unit and shares above and below range. Pure.
// Only tallies are kept, so patients can be added a slice at a time. Masked at the end (ND-2).
const { startValues, addValues, finishValues } = require('../population/values.js');

const SMALL = 5;
const MOST = 30; // labs listed, a demo value (ND-6)

const startGroupLabs = () => ({});

// members: each group patient's results, as labs.js takes them.
function addGroupLabs(state, members) {
  for (const results of members) {
    for (const [key, rows] of Map.groupBy(results, (r) => JSON.stringify([r.system, r.code]))) {
      const { system, code } = rows[0];
      const lab = state[key] ??= { system, code, patients: 0, values: startValues() };
      lab.patients += 1;
      addValues(lab.values, new Map([['', rows]]));
    }
  }
  return state;
}

// size: patients in the group. matched: elements used to match, which are marked, as the group was chosen by them.
// A lab under 5 patients is not listed. Its count is hidden when those without it number 1 to 4.
function finishGroupLabs(state, size, matched = []) {
  const chosen = new Set(matched.map((e) => JSON.stringify([e.system, e.code])));
  return Object.entries(state).filter(([, lab]) => lab.patients >= SMALL)
    .sort(([a, x], [b, y]) => y.patients - x.patients || a.localeCompare(b)).slice(0, MOST)
    .map(([key, { system, code, patients, values }]) => ({
      system, code, patients: size - patients > 0 && size - patients < SMALL ? null : patients,
      matchedOn: chosen.has(key), ...finishValues(values, patients),
    }));
}

module.exports = { startGroupLabs, addGroupLabs, finishGroupLabs };
