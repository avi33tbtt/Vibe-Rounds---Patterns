// What a model may read of a result (row P17.3, ND-21, ND-2). Built field by field, so anything else in a result,
// such as ids, rows, exact dates or a new field, is left behind. Counts are 0, 5 or more, or "<5".
const { sendable } = require('../ai/triage.js');

const SMALL = 5;
const MOST_LISTED = 30; // a demo value, to keep a call small (ND-6)

const count = (n) => (n === 0 || (Number.isInteger(n) && n >= SMALL) ? n : '<5');
// The lab summary hides a count with no number when it, or what is left of the whole, is under 5. It stays
// hidden: "<5" would be untrue when the hidden part is the rest.
const orHidden = (n) => (n === null ? null : count(n));
const number = (x) => (Number.isFinite(x) ? Math.round(x * 1000) / 1000 : null);
const split = (list) => (list ?? []).map(({ name, patients }) => ({ name: String(name).slice(0, 100), patients: count(patients) }));
const year = (d) => (/^\d{4}/.test(d ?? '') ? d.slice(0, 4) : null);
const spread = (s) => (s ? { average: number(s.average), q1: number(s.q1), median: number(s.median), q3: number(s.q3) } : null);

// Elements that can be sent, each with its loaded name. names: Map("system|code" -> name). A name is data only.
const listed = (list, names, more) => (list ?? []).filter(sendable).slice(0, MOST_LISTED).map((e) => {
  const name = names.get(`${e.system}|${e.code}`);
  return { system: e.system, code: e.code, name: typeof name === 'string' ? name.slice(0, 200) : null, ...more(e) };
});
const together = (e) => ({ patients: count(e.patients), share: number(e.share), baseRate: number(e.baseRate) });

// One view for each step a run may hold. A step with no view here shows nothing.
const VIEWS = {
  overview: (r) => (r.patients === '<5' ? { patients: '<5' } : {
    patients: count(r.patients), records: r.records, firstYear: year(r.first), lastYear: year(r.last),
    recordsPerPatient: spread(r.recordsPerPatient), age: spread(r.age), ageKnown: split(r.ageKnown), sex: split(r.sex),
  }),
  burden: (r, names) => ({
    conditionsPerPatient: r.perPatient && split(r.perPatient),
    combinations: r.combinations.slice(0, MOST_LISTED)
      .map((c) => ({ elements: listed(c.elements, names, () => ({})), patients: count(c.patients), whole: c.elements.length }))
      .filter((c) => c.elements.length === c.whole).map(({ whole: _whole, ...c }) => c),
  }),
  element: (r, names) => (r.patients === '<5' ? { patients: '<5' } : {
    patients: count(r.patients), age: split(r.age), sex: split(r.sex), years: split(r.years),
    recordedWith: listed(r.goesWith, names, together), treatments: listed(r.treatments, names, together),
  }),
  labs: (r, names) => ({
    tests: listed(r.tests, names, (t) => ({
      unit: typeof t.unit === 'string' ? t.unit.slice(0, 40) : null, patients: count(t.patients),
      range: t.range && {
        judged: count(t.range.judged),
        above: { patients: orHidden(t.range.above.patients), share: number(t.range.above.share) },
        below: { patients: orHidden(t.range.below.patients), share: number(t.range.below.share) },
      },
      trends: split(t.trends),
    })),
  }),
  sequences: (r, names) => ({
    windowDays: r.windowDays,
    chains: r.chains.slice(0, MOST_LISTED)
      .map((c) => ({ steps: listed(c.steps, names, () => ({})), patients: count(c.patients), whole: c.steps.length }))
      // A chain with a step that cannot be sent would read as a different chain.
      .filter((c) => c.steps.length === c.whole).map(({ whole: _whole, ...c }) => c),
  }),
};

// Subtracting two group sizes must not give 1 to 4 patients.
const givesAway = (n, earlier) => earlier.some((m) => m !== n && Math.abs(m - n) < SMALL);

// result: of one research run. shown: group sizes the model already has in this agent run; this one is added.
function viewRun(result, names, shown) {
  const f = result.feasibility;
  if (!f.runnable) return { patients: count(f.eligible), withheld: 'This group is too small to analyse' };
  if (givesAway(f.eligible, shown)) return { withheld: 'This group is within 5 patients of an earlier one' };
  shown.push(f.eligible);
  return {
    patients: count(f.eligible), of: count(f.of), leftOut: split(f.left), coverage: split(f.coverage),
    followUp: split(f.followUp),
    steps: result.steps.filter((s) => Object.hasOwn(VIEWS, s.op))
      .map((s) => ({ operation: s.op, ...VIEWS[s.op](s.result, names) })),
  };
}

// The list of elements of the batch, most patients first. kind narrows it.
function viewElements(elements, names, { kind } = {}) {
  const found = elements.filter((e) => e.patients >= SMALL && (!kind || e.kind === kind))
    .sort((a, b) => b.patients - a.patients || `${a.system}|${a.code}`.localeCompare(`${b.system}|${b.code}`));
  return { elements: listed(found, names, (e) => ({ kind: e.kind, patients: count(e.patients) })) };
}

// Gaps in the records by resource type, from the quality checks. Only counts over 5 or more patients keep a number.
const PROBLEMS = ['missingDate', 'missingCode', 'missingName', 'unknownSystem', 'duplicates'];
const gap = (c) => ({ records: Number.isInteger(c.records) && c.patients !== '<5' ? c.records : null, patients: count(c.patients) });

function viewQuality({ types, labUnits }) {
  return {
    types: types.map((t) => ({
      resourceType: t.resourceType, all: gap(t.all), ...Object.fromEntries(PROBLEMS.map((p) => [p, gap(t[p])])),
    })),
    labResultsWithNoUnit: gap(labUnits.missing),
    testsRecordedInMoreThanOneUnit: labUnits.mixed.length,
  };
}

module.exports = { viewRun, viewElements, viewQuality };
