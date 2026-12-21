// Share with the second element among patients with and without the first, at any time: crude, by sex and by
// age band (ND-38). Risk difference with a 95% Newcombe interval. No pooled score, no adjustment, not cause.
const { wilson } = require('../patterns/statistics.js');

const LEAST = 20; // Patients needed on each side. Demo value (ND-6).
const SMALL = 5;

const keyOf = ({ system, code }) => `${system}|${code}`;
const fits = (cells) => cells.every((n) => n === 0 || n >= SMALL);
const shows = ([a, b, c, d]) => a + b >= LEAST && c + d >= LEAST && fits([a, b, c, d]);
const add = (x, y) => x.map((n, i) => n + y[i]);
const size = (cells) => cells.reduce((sum, n) => sum + n, 0);

// Age at the first day-dated record. Demo bands (ND-6).
function ageBand(birth, first) {
  if (!birth || !first) return 'unknown';
  const age = Number(first.slice(0, 4)) - Number(birth.slice(0, 4)) - (first.slice(5, 10) < birth.slice(5, 10) ? 1 : 0);
  return age < 40 ? 'under 40' : age < 65 ? '40 to 64' : '65 and over';
}

const startStrata = () => ({ all: {}, sex: {}, age: {} });

// byPatient: Map(patient -> rows of { system, code, start }). people: Map(patient -> { sex, birth }).
function addStrata(state, byPatient, people, from, to) {
  for (const [patient, rows] of byPatient) {
    const has = (e) => rows.some((r) => keyOf(r) === keyOf(e));
    const cell = (has(from) ? 0 : 2) + (has(to) ? 0 : 1);
    const { sex, birth } = people.get(patient) ?? {};
    const first = rows.map((r) => r.start).filter((t) => t?.length >= 10).sort()[0];
    const strata = { all: 'Everyone', sex: ['female', 'male'].includes(sex) ? sex : 'other or unknown', age: ageBand(birth, first) };
    for (const [dimension, name] of Object.entries(strata)) {
      (state[dimension][name] ??= [0, 0, 0, 0])[cell] += 1;
    }
  }
  return state;
}

function difference([a, b, c, d]) {
  const [n, m] = [a + b, c + d];
  const [p, q] = [a / n, c / m];
  const [x, y] = [wilson(a, n), wilson(c, m)];
  return {
    withFirst: { patients: n, both: a }, without: { patients: m, both: c }, difference: p - q,
    low: p - q - Math.hypot(p - x.low, y.high - q), high: p - q + Math.hypot(x.high - p, q - y.low),
  };
}

// Strata add up to the crude row, so a hidden one could be worked out by subtraction. Hidden strata are
// therefore at least two, and their summed cells hold no small number (ND-2).
function hiddenIn(entries) {
  const hidden = new Set(entries.filter(([, cells]) => !shows(cells)).map(([name]) => name));
  const safe = () => !hidden.size || (hidden.size > 1
    && fits(entries.filter(([name]) => hidden.has(name)).map(([, c]) => c).reduce(add)));
  for (const [name] of entries.toSorted(([, x], [, y]) => size(x) - size(y))) {
    if (safe()) break;
    hidden.add(name);
  }
  return hidden;
}

function finishStrata(state) {
  const crude = shows(state.all.Everyone ?? [0, 0, 0, 0]);
  const rows = (dimension) => {
    const entries = Object.entries(state[dimension]).sort(([a], [b]) => a.localeCompare(b));
    const hidden = hiddenIn(entries);
    return entries.map(([name, cells]) => ({
      dimension, name, result: crude && !hidden.has(name) ? difference(cells) : null,
    }));
  };
  return { rows: ['all', 'sex', 'age'].flatMap(rows) };
}

module.exports = { startStrata, addStrata, finishStrata };
