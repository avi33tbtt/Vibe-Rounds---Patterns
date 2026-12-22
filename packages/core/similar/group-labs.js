// The labs of a similar group (row P13.8): spread per unit and shares above and below range. Pure.
// Only tallies are kept, so patients can be added a slice at a time. Masked at the end (ND-2).
const { startValues, addValues, finishValues } = require('../population/values.js');
const { mask } = require('../labs/spread.js');
const { TRENDS, trendOf } = require('./labs.js');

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
      for (const [unit, mine] of Map.groupBy(rows, (r) => r.unit ?? '')) {
        const trend = trendOf(mine);
        if (!trend) continue;
        const tally = (lab.trends ??= {})[unit] ??= TRENDS.map(() => 0);
        tally[TRENDS.indexOf(trend.is)] += 1;
      }
      addValues(lab.values, new Map([['', rows]]));
    }
  }
  return state;
}

// The mix is given only when those with a trend, and those without one, can each be told apart safely (ND-2).
function mixOf(trends, patients, size) {
  const safe = (n) => n === 0 || n >= SMALL;
  return Object.entries(trends).sort(([a], [b]) => a.localeCompare(b)).flatMap(([unit, counts]) => {
    const judged = counts.reduce((sum, n) => sum + n, 0);
    if (judged < SMALL || !safe(patients - judged) || !safe(size - judged)) return [];
    const masked = mask(counts);
    return [{ unit: unit || null, judged, ...Object.fromEntries(TRENDS.map((name, i) => [name, masked[i]])) }];
  });
}

// size: patients in the group. matched: elements used to match, which are marked, as the group was chosen by them.
// A lab under 5 patients is not listed. Its count is hidden when those without it number 1 to 4.
function finishGroupLabs(state, size, matched = []) {
  const chosen = new Set(matched.map((e) => JSON.stringify([e.system, e.code])));
  return Object.entries(state).filter(([, lab]) => lab.patients >= SMALL)
    .sort(([a, x], [b, y]) => y.patients - x.patients || a.localeCompare(b)).slice(0, MOST)
    .map(([key, { system, code, patients, values, trends = {} }]) => {
      const mix = mixOf(trends, patients, size);
      return {
        system, code, patients: size - patients > 0 && size - patients < SMALL ? null : patients,
        matchedOn: chosen.has(key), ...finishValues(values, patients), ...(mix.length && { trends: mix }),
      };
    });
}

module.exports = { startGroupLabs, addGroupLabs, finishGroupLabs };
