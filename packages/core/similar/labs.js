// Lenses over lab results (plan section 15, row P13.7). Pure.
// A result is { system, code, time, timeKind, value, unit, flag }, value a number or null and flag as stored.
// Units stay apart and nothing is converted; high and low come only from the source (ND-6). Effective and recorded
// times are never mixed (ND-5). A patient with no result does not match, which is not a negative finding (ND-17).
const { flagOf } = require('../labs/flag.js');
const { at, sorted } = require('../labs/spread.js');
const { HIGH, LOW, NORMAL } = require('../population/values.js');

const PICKS = ['latest', 'first', 'highest', 'lowest'];
const FLAGS = { high: HIGH, low: LOW, normal: NORMAL };
const MOST_LABS = 20; // a guard on request size, not a clinical rule
const TRENDS = ['rising', 'falling', 'steady', 'swinging'];
const LEAST_DATED = 3;
const SLACK = 0.1; // change under this share of the median counts as level, a demo value (ND-6)
const CROSSINGS = ['out', 'back'];

const isElement = (e) => typeof e?.system === 'string' && e.system !== '' && typeof e.code === 'string' && e.code !== '';
const isUnit = (unit) => unit === null || typeof unit === 'string';
const flagged = (row, is) => FLAGS[is].includes(flagOf(row.value, row.unit, row.flag ?? {}).flag);
const shown = ({ system, code, time, timeKind, value, unit }) => ({ system, code, time, timeKind, value, unit });
const resultsOf = (patient, { system, code }) => (patient.labs ?? []).filter((r) => r.system === system && r.code === code);

// Dated results of one time kind: effective where the lab has any, else recorded.
function dated(rows) {
  const found = rows.filter((r) => r.time);
  const kind = found.some((r) => r.timeKind === 'effective') ? 'effective' : found[0]?.timeKind;
  return found.filter((r) => r.timeKind === kind);
}

// The chosen result, with every other that ties with it: the same time, or the same value.
function pickedOf(rows, { pick, unit }) {
  const byValue = pick === 'highest' || pick === 'lowest';
  // Highest and lowest mean something only among numbers of one unit; they need no date.
  const pool = byValue ? rows.filter((r) => Number.isFinite(r.value) && r.unit === unit) : dated(rows);
  if (!pool.length) return [];
  const of = (r) => (byValue ? r.value : r.time);
  const want = pick === 'latest' || pick === 'highest' ? 1 : -1;
  const best = pool.map(of).reduce((a, b) => ((b > a ? 1 : -1) === want && b !== a ? b : a));
  return pool.filter((r) => of(r) === best);
}

const wrongPick = ({ pick, unit }) => {
  if (!PICKS.includes(pick)) return 'needs latest, first, highest or lowest';
  return (pick === 'highest' || pick === 'lowest') && !isUnit(unit) ? 'needs a unit for highest or lowest' : null;
};

// The trend of one lab's numbers in one unit over 3 or more dated times, or null. Results at one time count
// once, by their median. Gives the first and last used.
function trendOf(rows) {
  const points = [...Map.groupBy(dated(rows.filter((r) => Number.isFinite(r.value))), (r) => r.time)]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([, mine]) => [...mine].sort((a, b) => a.value - b.value)[Math.ceil(mine.length / 2) - 1]);
  if (points.length < LEAST_DATED) return null;
  const values = points.map((p) => p.value);
  const slack = SLACK * Math.abs(at(sorted(values), 0.5));
  const steps = values.slice(1).map((v, i) => v - values[i]);
  const net = values.at(-1) - values[0];
  let is = 'swinging';
  if (Math.max(...values) - Math.min(...values) <= slack) is = 'steady';
  else if (net > slack && steps.every((s) => s >= -slack)) is = 'rising';
  else if (-net > slack && steps.every((s) => s <= slack)) is = 'falling';
  return { is, first: points[0], last: points.at(-1) };
}

// The latest pair of neighbouring results that went out of range ("out") or back into it ("back"). Only the
// source's flag or range says which is which. A time with results both in and out is not judged.
function crossingOf(rows, to) {
  const times = [...Map.groupBy(dated(rows), (r) => r.time)].sort(([a], [b]) => a.localeCompare(b))
    .map(([, mine]) => {
      const states = new Set(mine.flatMap((r) => {
        if (flagged(r, 'high') || flagged(r, 'low')) return ['out'];
        return flagged(r, 'normal') ? ['in'] : [];
      }));
      return states.size === 1 ? { state: [...states][0], row: mine[0] } : null;
    }).filter(Boolean);
  const from = to === 'out' ? 'in' : 'out';
  const i = times.findLastIndex((t, n) => n > 0 && times[n - 1].state === from && t.state !== from);
  return i < 0 ? null : [times[i - 1].row, times[i].row];
}

// Each test gives the results it matched on, or false.
const LAB_LENSES = {
  // The chosen result of one lab, in one unit, is inside a band. Both ends count.
  labValue: {
    wrong: (f) => {
      if (!isElement(f)) return 'needs a system and a code';
      if (!isUnit(f.unit)) return 'needs a unit, or null for none';
      const ends = [f.min, f.max].filter((x) => x !== undefined);
      if (!ends.length || !ends.every(Number.isFinite) || f.min > f.max) return 'needs a lowest value, a highest or both';
      return wrongPick(f);
    },
    test: (_codes, f, patient) => {
      // The result is chosen among this unit only, so another unit never stands in for it.
      const rows = resultsOf(patient, f).filter((r) => Number.isFinite(r.value) && r.unit === f.unit);
      const hit = pickedOf(rows, f).find((r) => r.value >= (f.min ?? -Infinity) && r.value <= (f.max ?? Infinity));
      return hit ? [shown(hit)] : false;
    },
  },
  // The chosen result of one lab is high, low or normal by the file's flag or stored range.
  labFlag: {
    wrong: (f) => {
      if (!isElement(f)) return 'needs a system and a code';
      return Object.hasOwn(FLAGS, f.is ?? '') ? wrongPick(f) : 'needs high, low or normal';
    },
    test: (_codes, f, patient) => {
      const hit = pickedOf(resultsOf(patient, f), f).find((r) => flagged(r, f.is));
      return hit ? [shown(hit)] : false;
    },
  },
  labTrend: {
    wrong: (f) => {
      if (!isElement(f)) return 'needs a system and a code';
      if (!isUnit(f.unit)) return 'needs a unit, or null for none';
      return TRENDS.includes(f.is) ? null : 'needs rising, falling, steady or swinging';
    },
    test: (_codes, f, patient) => {
      const found = trendOf(resultsOf(patient, f).filter((r) => r.unit === f.unit));
      return found?.is === f.is ? [shown(found.first), shown(found.last)] : false;
    },
  },
  labCrossing: {
    wrong: (f) => {
      if (!isElement(f)) return 'needs a system and a code';
      return CROSSINGS.includes(f.to) ? null : 'needs out or back';
    },
    test: (_codes, f, patient) => crossingOf(resultsOf(patient, f), f.to)?.map(shown) ?? false,
  },
  // Several labs flagged the same way at once: on one day, by one kind of time. The latest such day is given.
  labCombination: {
    wrong: ({ labs, is }) => {
      if (!Array.isArray(labs) || labs.length < 2 || labs.length > MOST_LABS || !labs.every(isElement)
        || new Set(labs.map((l) => JSON.stringify([l.system, l.code]))).size !== labs.length) {
        return `needs 2 to ${MOST_LABS} different labs`;
      }
      return Object.hasOwn(FLAGS, is ?? '') ? null : 'needs high, low or normal';
    },
    test: (_codes, { labs, is }, patient) => {
      const days = labs.map((lab) => new Map(resultsOf(patient, lab)
        .filter((r) => r.time?.length >= 10 && flagged(r, is))
        .map((r) => [`${r.time.slice(0, 10)}|${r.timeKind}`, r])));
      const day = [...days[0].keys()].filter((d) => days.every((found) => found.has(d))).sort().at(-1);
      return day ? days.map((found) => shown(found.get(day))) : false;
    },
  },
};

module.exports = { LAB_LENSES, PICKS, TRENDS, trendOf };
