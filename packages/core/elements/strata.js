// Share with the second element among patients with and without the first, at any time: crude, by sex and by
// age band (ND-38), and by record density (P10.5). Risk difference with a 95% Newcombe interval. No pooled score, no adjustment, not cause.
const { wilson } = require('../patterns/statistics.js');

const LEAST = 20; // Patients needed on each side. Demo value (ND-6).
const SMALL = 5;

const keyOf = ({ system, code }) => `${system}|${code}`;
const fits = (cells) => cells.every((n) => n === 0 || n >= SMALL);
const enough = ([a, b, c, d]) => a + b >= LEAST && c + d >= LEAST;
const shows = (cells) => enough(cells) && fits(cells);
const add = (x, y) => x.map((n, i) => n + y[i]);
const size = (cells) => cells.reduce((sum, n) => sum + n, 0);

// Age at the first day-dated record. Demo bands (ND-6).
function ageAt(birth, day) {
  if (!birth || !day) return null;
  const age = Number(day.slice(0, 4)) - Number(birth.slice(0, 4)) - (day.slice(5, 10) < birth.slice(5, 10) ? 1 : 0);
  return age >= 0 ? age : null; // born after the record: the dates disagree
}

function ageBand(birth, first) {
  const age = ageAt(birth, first);
  if (age === null) return 'unknown';
  return age < 40 ? 'under 40' : age < 65 ? '40 to 64' : '65 and over';
}

const startStrata = () => ({ all: {}, sex: {}, age: {}, density: [] });

// byPatient: Map(patient -> rows of { system, code, start }). people: Map(patient -> { sex, birth, records }).
function addStrata(state, byPatient, people, from, to) {
  for (const [patient, rows] of byPatient) {
    const has = (e) => rows.some((r) => keyOf(r) === keyOf(e));
    const cell = (has(from) ? 0 : 2) + (has(to) ? 0 : 1);
    const { sex, birth, records } = people.get(patient) ?? {};
    // The cut needs every patient, so the groups are made at the end.
    if (records !== undefined) state.density.push([records, cell]);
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

// Heavy users: more records than three quarters of patients, as in the recording checks. Demo cut (ND-6).
function byDensity(patients) {
  const sorted = patients.map(([records]) => records).sort((x, y) => x - y);
  const cut = sorted[Math.ceil(sorted.length * 0.75) - 1];
  const groups = {};
  for (const [records, cell] of patients) {
    (groups[records > cut ? 'heaviest users' : 'others'] ??= [0, 0, 0, 0])[cell] += 1;
  }
  return groups;
}

// A subgroup is unusual when the difference in everyone lies outside its 95% interval. A demo rule (ND-6),
// not a test: with several groups, some stand out by chance.
// open is for the owner's own screen only (ND-57): small groups are given and marked. A side under 20 stays
// without a figure, as that is about a usable difference, not about hiding.
function finishStrata(state, open) {
  const usable = open ? enough : shows;
  const crude = usable(state.all.Everyone ?? [0, 0, 0, 0]);
  const whole = crude ? difference(state.all.Everyone).difference : null;
  const groups = { ...state, records: byDensity(state.density) };
  const judged = (result) => ({ result, unusual: whole < result.low || whole > result.high });
  const rows = (dimension) => {
    const entries = Object.entries(groups[dimension]).sort(([a], [b]) => a.localeCompare(b));
    const hidden = hiddenIn(entries);
    const marked = (name, cells) => ({
      ...(crude && usable(cells) ? judged(difference(cells)) : { result: null, unusual: false }),
      ...((hidden.has(name) || !shows(state.all.Everyone)) && { small: true }),
    });
    return entries.map(([name, cells]) => ({
      dimension, name,
      ...(open ? marked(name, cells)
        : crude && !hidden.has(name) ? judged(difference(cells)) : { result: null, unusual: false }),
    }));
  };
  return { ...(open && { open: true }), rows: ['all', 'sex', 'age', 'records'].flatMap(rows) };
}

module.exports = { startStrata, addStrata, finishStrata, ageAt, ageBand };
