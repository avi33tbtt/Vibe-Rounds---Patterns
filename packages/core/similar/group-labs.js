// The labs of a similar group (row P13.8): spread per unit and shares above and below range. Pure.
// Only tallies are kept, so patients can be added a slice at a time. Masked at the end (ND-2).
const { startValues, addValues, finishValues } = require('../population/values.js');
const { mask } = require('../labs/spread.js');
const { TRENDS, trendOf } = require('./labs.js');

const SMALL = 5;
const MOST = 30; // labs listed, a demo value (ND-6)
const LINES = 30; // patient lines drawn for one unit, a demo value (ND-6)

const startGroupLabs = () => ({});

const median = (values) => [...values].sort((a, b) => a - b)[Math.ceil(values.length / 2) - 1];

// One patient's median per year, per unit and kind of time, which are never drawn together (ND-5, ND-6).
function addSeries(series, rows) {
  const dated = rows.filter((r) => Number.isFinite(r.value) && r.time?.length >= 4);
  for (const [id, mine] of Map.groupBy(dated, (r) => JSON.stringify([r.unit ?? '', r.timeKind]))) {
    const found = series[id] ??= { patients: 0, years: {}, lines: [] };
    const line = [...Map.groupBy(mine, (r) => r.time.slice(0, 4))].sort(([a], [b]) => a.localeCompare(b))
      .map(([year, inYear]) => [Number(year), median(inYear.map((r) => r.value))]);
    for (const [year, value] of line) (found.years[year] ??= []).push(value);
    found.patients += 1;
    if (line.length > 1 && found.lines.length < LINES) found.lines.push(line);
  }
}

// A median is given for a year with 5 or more patients, and a chart only with 2 or more such years. The lines
// carry no ids and are for the owner's own session (ND-36).
function chartsOf(series) {
  return Object.entries(series).sort(([a], [b]) => a.localeCompare(b)).flatMap(([id, { patients, years, lines }]) => {
    const medians = Object.entries(years).filter(([, v]) => v.length >= SMALL)
      .map(([year, v]) => [Number(year), median(v)]);
    if (patients < SMALL || medians.length < 2) return [];
    const [unit, timeKind] = JSON.parse(id);
    return [{ unit: unit || null, timeKind, medians, lines }];
  });
}

// members: each group patient's results, as labs.js takes them.
function addGroupLabs(state, members) {
  for (const results of members) {
    for (const [key, rows] of Map.groupBy(results, (r) => JSON.stringify([r.system, r.code]))) {
      const { system, code } = rows[0];
      const lab = state[key] ??= { system, code, patients: 0, values: startValues() };
      lab.patients += 1;
      addSeries(lab.series ??= {}, rows);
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
    .map(([key, { system, code, patients, values, trends = {}, series = {} }]) => {
      const mix = mixOf(trends, patients, size);
      const charts = chartsOf(series);
      return {
        system, code, patients: size - patients > 0 && size - patients < SMALL ? null : patients,
        matchedOn: chosen.has(key), ...finishValues(values, patients), ...(mix.length && { trends: mix }), ...(charts.length && { charts }),
      };
    });
}

module.exports = { startGroupLabs, addGroupLabs, finishGroupLabs };
