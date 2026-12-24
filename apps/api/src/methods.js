const { compareCurves } = require('../../../packages/core/ml/logrank.js');
const { sequenceReport } = require('../../../packages/core/ml/sequence-report.js');

// The statistical and ML methods that run as jobs (row P26.4b). Each has a version (raise it when its output
// changes), settings(body) giving checked settings or throwing, and result(data, settings) giving a result that
// is already masked (ND-2) and holds no patient ids. data: { timelines, leftOut, names, patients }.
const KINDS = ['onset', 'effective', 'recorded', 'encounter']; // one per run, never mixed (ND-5)

// A number in range, or the given default.
function number(value, fallback, min, max, name) {
  const n = value ?? fallback;
  if (!Number.isInteger(n) || n < min || n > max) throw new Error(`${name} must be a whole number from ${min} to ${max}`);
  return n;
}

function timeKind(value = 'onset') {
  if (!KINDS.includes(value)) throw new Error(`The kind of date must be one of: ${KINDS.join(', ')}`);
  return value;
}

const shown = (n) => (n > 0 && n < 5 ? '<5' : n);

// How much of the batch a timeline of one kind of date can use.
const coverage = {
  version: 1,
  settings: (body) => ({ timeKind: timeKind(body.timeKind) }),
  result: ({ timelines, leftOut, patients }) => {
    // Either part being small hides both, or one gives the other away.
    const small = [timelines.size, leftOut.patients].some((n) => n > 0 && n < 5);
    return { patients: shown(patients), used: small ? null : timelines.size, leftOut: small ? null : leftOut.patients };
  },
};

// Frequent orders of codes (rows P27.1 to P27.3). least is never under 5 (ND-2).
const sequences = {
  version: 1,
  settings: (body) => ({
    timeKind: timeKind(body.timeKind),
    least: number(body.least, 10, 5, 100000, 'Least patients'),
    maxLength: number(body.maxLength, 3, 2, 4, 'Longest order'),
    maxGap: number(body.maxGap, 36500, 1, 36500, 'Largest gap in days'),
  }),
  result: ({ timelines, leftOut, names }, settings) => {
    const rows = sequenceReport(timelines, settings);
    return {
      used: timelines.size < 5 ? null : timelines.size,
      leftOut: leftOut.patients > 0 && leftOut.patients < 5 ? '<5' : leftOut.patients,
      // Each step carries what is needed to open the order as a draft pattern.
      rows: rows.map(({ codes, ...row }) => ({
        ...row,
        steps: codes.map((key) => {
          const at = key.indexOf('|');
          return { system: key.slice(0, at), code: key.slice(at + 1), name: names.get(key) };
        }),
      })),
    };
  },
};

// Time from one record to another, in two groups (row P28.2a). The group is fixed by what was recorded on or
// before the start day, so nothing later decides it. Keys are "system|code".
const survivalCompare = {
  version: 1,
  settings: (body) => {
    const keys = [body.from, body.to, body.group];
    if (!keys.every((k) => typeof k === 'string' && k.includes('|') && k.length <= 512) || new Set(keys).size !== 3) {
      throw new Error('Three different elements are needed');
    }
    return { timeKind: timeKind(body.timeKind), from: body.from, to: body.to, group: body.group };
  },
  result: ({ timelines, lastDay, names }, { from, to, group }) => {
    const groups = [[], []];
    let already = 0;
    for (const [patient, steps] of timelines) {
      const first = new Map(steps.flatMap((s) => s.codes.map((code) => [code, s.day])));
      const start = first.get(from);
      if (!start) continue;
      const end = first.get(to);
      if (end && end <= start) already += 1;
      else {
        const days = (Date.parse(end ?? lastDay.get(patient)) - Date.parse(start)) / 86400000;
        groups[first.get(group) <= start ? 0 : 1].push([days, end ? 1 : 0]);
      }
    }
    return {
      names: [from, to, group].map((key) => names.get(key) ?? key),
      already: shown(already),
      ...compareCurves(...groups),
    };
  },
};

module.exports = { METHODS: { coverage, sequences, 'survival-compare': survivalCompare }, number, timeKind, shown };
