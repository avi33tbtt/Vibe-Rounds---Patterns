const { associationRules } = require('../../../packages/core/ml/fpgrowth.js');
const { cox } = require('../../../packages/core/ml/cox.js');
const { checkProportional } = require('../../../packages/core/ml/cox-check.js');
const { groupReport } = require('../../../packages/core/ml/group-report.js');
const { transitions } = require('../../../packages/core/ml/markov.js');
const { predictionReport } = require('../../../packages/core/ml/prediction-report.js');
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

// Cox model from one record to another (row P28.4a). Each covariate is "recorded by the start day or not".
const PER_COVARIATE = 10; // outcomes needed for each covariate, a demo value (ND-6)

const coxModel = {
  version: 1,
  settings: (body) => {
    const { covariates } = body;
    const keys = [body.from, body.to, ...(Array.isArray(covariates) ? covariates : [])];
    if (!Array.isArray(covariates) || covariates.length < 1 || covariates.length > 3
      || !keys.every((k) => typeof k === 'string' && k.includes('|') && k.length <= 512) || new Set(keys).size !== keys.length) {
      throw new Error('A start, an outcome and 1 to 3 covariates, all different, are needed');
    }
    return { timeKind: timeKind(body.timeKind), from: body.from, to: body.to, covariates };
  },
  result: ({ timelines, lastDay, names }, { from, to, covariates }) => {
    const rows = [];
    for (const [patient, steps] of timelines) {
      const first = new Map(steps.flatMap((s) => s.codes.map((code) => [code, s.day])));
      const start = first.get(from);
      const end = first.get(to);
      if (!start || (end && end <= start)) continue;
      const days = (Date.parse(end ?? lastDay.get(patient)) - Date.parse(start)) / 86400000;
      rows.push({ days, event: end ? 1 : 0, x: covariates.map((key) => (first.get(key) <= start ? 1 : 0)) });
    }
    const named = { from: names.get(from) ?? from, to: names.get(to) ?? to };
    const events = rows.filter((r) => r.event).length;
    // Each cell of covariate by outcome must be empty-free and not small, or a ratio could point at a few people.
    const thin = covariates.some((_, i) => [0, 1].some((value) => [0, 1].some(
      (event) => rows.filter((r) => r.x[i] === value && r.event === event).length < 5)));
    if (events < PER_COVARIATE * covariates.length || thin) {
      return { ...named, refused: 'Too few patients or outcomes in some group to fit this model.' };
    }
    const fit = cox(rows);
    if (!fit) return { ...named, refused: 'The model did not settle on these records.' };
    const check = checkProportional(rows, fit.coefficients);
    return {
      ...named, patients: rows.length, events,
      terms: fit.coefficients.map((b, i) => ({
        name: names.get(covariates[i]) ?? covariates[i], ratio: Math.exp(b),
        low: Math.exp(b - 1.959964 * fit.errors[i]), high: Math.exp(b + 1.959964 * fit.errors[i]), proportionalP: check[i].p,
      })),
    };
  },
};

// "Those with these also have that", over code sets (row P29.2a). Time plays no part, so every dated code of the
// chosen kind counts alike.
const rules = {
  version: 1,
  settings: (body) => ({ timeKind: timeKind(body.timeKind), least: number(body.least, 10, 5, 100000, 'Least patients') }),
  result: ({ timelines, names }, { least }) => {
    const sets = new Map([...timelines].map(([patient, steps]) => [patient, steps.flatMap((s) => s.codes)]));
    const total = sets.size;
    const having = new Map();
    for (const codes of sets.values()) for (const code of codes) having.set(code, (having.get(code) ?? 0) + 1);
    const rest = (n) => n > 0 && n < 5;
    return {
      used: rest(total) ? '<5' : total,
      rules: associationRules(sets, { least }).map((r) => {
        // A share that leaves 1 to 4 patients over is hidden, and the lift with it (ND-2).
        const when = Math.round(r.patients / r.confidence);
        const hidden = rest(when - r.patients) || rest(total - having.get(r.then));
        return {
          when: r.when.map((key) => ({ key, name: names.get(key) })), then: { key: r.then, name: names.get(r.then) },
          patients: r.patients, confidence: hidden ? null : r.confidence, base: hidden ? null : r.base, lift: hidden ? null : r.lift,
        };
      }),
    };
  },
};

// Groups of patients with alike code sets (row P29.5a), by clustering or topics. A group has no clinical name.
const groups = {
  version: 1,
  settings: (body) => {
    const way = body.way ?? 'clusters';
    if (!['clusters', 'topics'].includes(way)) throw new Error('The way of grouping must be clusters or topics');
    return { timeKind: timeKind(body.timeKind), way, groups: number(body.groups, 4, 2, 8, 'Groups'), seed: 1 };
  },
  result: ({ timelines, names }, settings) => {
    if (timelines.size < 5) return { used: null, hiddenGroups: 0, codes: [], groups: [] };
    const report = groupReport(new Map([...timelines].map(([patient, steps]) => [patient, steps.flatMap((s) => s.codes)])), settings);
    return { ...report, codes: report.codes.map((key) => ({ key, name: names.get(key) })) };
  },
};

// Which record comes next (row P30.3a). A link of fewer than "least" patients is left out, and a share that leaves
// 1 to 4 patients over is hidden (ND-2). Only the largest links are given, so the map can be read.
const MOST_LINKS = 30;

const pathways = {
  version: 1,
  settings: (body) => ({ timeKind: timeKind(body.timeKind), least: number(body.least, 10, 5, 100000, 'Least patients') }),
  result: ({ timelines, names }, { least }) => {
    const { from, links } = transitions(timelines);
    const enough = links.filter((l) => l.patients >= least);
    return {
      used: timelines.size < 5 ? null : timelines.size,
      more: Math.max(0, enough.length - MOST_LINKS),
      links: enough.slice(0, MOST_LINKS).map((l) => ({
        from: { key: l.from, name: names.get(l.from) }, to: { key: l.to, name: names.get(l.to) }, patients: l.patients,
        share: from.get(l.from) - l.patients > 0 && from.get(l.from) - l.patients < 5 ? null : l.share,
      })),
    };
  },
};

// Research only (row P31.4a, ND-65): how well a later record can be told from earlier ones. No patient scores.
const prediction = {
  version: 2,
  settings: (body) => {
    const { target, index } = body;
    if (typeof target !== 'string' || !target.includes('|') || target.length > 512) throw new Error('An element to predict is needed');
    if (index && !(/^\d{4}-\d{2}-\d{2}$/.test(index) && !Number.isNaN(Date.parse(index)))) throw new Error('The index day must be a date');
    return { timeKind: timeKind(body.timeKind), target, ...(index && { index }), seed: 1 };
  },
  result: ({ timelines, names }, settings) => ({ target: names.get(settings.target) ?? settings.target, ...predictionReport(timelines, settings) }),
};

module.exports = { METHODS: { prediction, pathways, groups, rules, coverage, sequences, 'survival-compare': survivalCompare, cox: coxModel }, number, timeKind, shown, KINDS };
