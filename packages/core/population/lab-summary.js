// Every lab test in a batch: share above and below range, and the mix of trends (plan section 16, row P15.4). Pure.
// Units are never mixed, and high and low come only from the source's flag or stored range (ND-6).
const { flagOf } = require('../labs/flag.js');
const { trendOf, TRENDS } = require('../similar/labs.js');
const { HIGH, LOW, NORMAL } = require('./values.js');

const SMALL = 5;
const FEW = 'too few dated results';

// rows: one patient's numeric results, each { system, code, time, timeKind, value, unit, flag }.
function addLabs(state, rows) {
  for (const [key, mine] of Map.groupBy(rows, (r) => JSON.stringify([r.system, r.code, r.unit ?? null]))) {
    const test = state[key] ??= { patients: 0, judged: 0, above: 0, below: 0, trends: {} };
    const flags = mine.map((r) => flagOf(r.value, r.unit, r.flag ?? {}).flag);
    test.patients += 1;
    if (flags.some((f) => [...HIGH, ...LOW, ...NORMAL].includes(f))) test.judged += 1;
    if (flags.some((f) => HIGH.includes(f))) test.above += 1;
    if (flags.some((f) => LOW.includes(f))) test.below += 1;
    const trend = trendOf(mine)?.is ?? FEW;
    test.trends[trend] = (test.trends[trend] ?? 0) + 1;
  }
  return state;
}

// ND-2: a count, and what is left of the whole after it, must each be 0 or 5 or more.
const safe = (n, of) => (n === 0 || n >= SMALL) && (of - n === 0 || of - n >= SMALL);

// Tests of 5 or more patients, most patients first.
function labsOf(state, splitOf) {
  return Object.entries(state).filter(([, t]) => t.patients >= SMALL)
    .sort(([x, a], [y, b]) => b.patients - a.patients || (x < y ? -1 : 1))
    .map(([key, { patients, judged, above, below, trends }]) => {
      const [system, code, unit] = JSON.parse(key);
      const share = (n) => (safe(n, judged) ? { patients: n, share: n / judged } : { patients: null, share: null });
      return {
        system, code, unit, patients,
        range: judged >= SMALL && safe(judged, patients) ? { judged, above: share(above), below: share(below) } : null,
        trends: splitOf(Object.fromEntries([...TRENDS, FEW].map((t) => [t, trends[t] ?? 0]))),
      };
    });
}

module.exports = { addLabs, labsOf };
