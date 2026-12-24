// One patient's contextual elements as Gantt lanes in groups (plan section 23). Pure.
// DEMO VALUES, NOT APPROVED (ND-6): the recent window and the rule for "active".
const { episodesOf, GAP_DAYS } = require('../elements/episodes.js');
const { flagOf } = require('../labs/flag.js');

const RECENT_DAYS = 90;
const DAY = 86_400_000;
const GROUPS = [
  ['diagnoses', 'Diagnoses and conditions'], ['findings', 'Findings and context'], ['treatments', 'Medications and treatments'],
  ['procedures', 'Procedures'], ['labs', 'Labs'], ['encounters', 'Encounters'], ['other', 'Other'],
];
const FLAGS = { H: 'high', HH: 'high', high: 'high', L: 'low', LL: 'low', low: 'low', N: 'normal', 'within range': 'normal' };
const ENDED = ['resolved', 'inactive', 'remission'];

const keyOf = (x) => `${x.system}|${x.code}`;
const dayOf = (t) => Date.parse(t.slice(0, 10));

function groupOf({ class: name, kind, types = [] }) {
  if (kind === 'treatment') return 'treatments';
  if (kind === 'procedure') return 'procedures';
  if (kind === 'investigation') return 'labs';
  if (name === 'clinical condition' || name === 'pregnancy') return 'diagnoses';
  return types.includes('Condition') ? 'findings' : 'other';
}

// Why an element counts as active, or null. The latest record speaks for the status.
// Not active never means resolved.
function activeReason(points, last) {
  const latest = points.toSorted((a, b) => (a.time_start ?? '').localeCompare(b.time_start ?? '')).at(-1);
  const clinical = latest.content?.clinicalStatus?.coding?.[0]?.code;
  const condition = latest.resource_type === 'Condition';
  if (clinical === 'active' || clinical === 'recurrence' || clinical === 'relapse') return 'status recorded as active';
  if (!condition && latest.content?.status === 'active') return 'status recorded as active';
  if (condition && (ENDED.includes(clinical) || latest.time_end)) return null;
  if (condition) return 'no end recorded';
  const recent = points.some((p) => [p.time_start, p.time_end]
    .some((t) => t && last - dayOf(t) <= RECENT_DAYS * DAY));
  return recent ? `recorded in the last ${RECENT_DAYS} days of the record` : null;
}

const quantity = (q) => (q?.value === undefined ? null : [q.comparator, q.value, q.unit].filter((x) => x !== undefined).join(' '));
const concept = (c) => c?.text ?? c?.coding?.[0]?.display ?? null;

// A lab result as recorded: a number with its unit, text, or the named parts of a panel. Null when none is stored.
function resultOf(content = {}) {
  const own = quantity(content.valueQuantity) ?? content.valueString ?? concept(content.valueCodeableConcept);
  if (own !== null) return own;
  const parts = (content.component ?? []).map((c) => [concept(c.code), quantity(c.valueQuantity)])
    .filter(([, value]) => value !== null).map((part) => part.filter(Boolean).join(' '));
  return parts.length ? parts.join(', ') : null;
}

function lane(element, points, last) {
  const { bars, ticks } = episodesOf(points);
  const flags = new Map();
  const results = [];
  for (const p of points) {
    const { value, unit } = p.content?.valueQuantity ?? {};
    const flag = FLAGS[flagOf(value, unit, p.flag ?? {}).flag];
    const text = element.kind === 'investigation' ? resultOf(p.content) : null;
    if (text !== null && p.time_start) results.push({ date: p.time_start, value: text, flag: flag ?? null });
    // Two results on one date: one out of range is the one shown.
    if (flag && p.time_start && (flag !== 'normal' || !flags.has(p.time_start))) flags.set(p.time_start, flag);
  }
  return {
    system: element.system, code: element.code, meaning: element.meaning ?? null, class: element.class,
    bars, ticks: ticks.map((date) => ({ date, flag: flags.get(date) ?? null })),
    ...(results.length && { results: results.sort((a, b) => a.date.localeCompare(b.date)) }),
    undated: points.filter((p) => !p.time_start).length, active: activeReason(points, last),
  };
}

// elements: readElements for one patient. points: readPoints for the same patient.
// encounters: rows of { class, time_start, time_end }.
function ganttOf({ elements, points, encounters = [] }) {
  const times = [...points, ...encounters].flatMap((p) => [p.time_start, p.time_end]).filter(Boolean);
  const last = times.length ? Math.max(...times.map(dayOf)) : 0;
  const byKey = Map.groupBy(points.filter((p) => p.code), keyOf);
  const lanes = elements.filter((e) => byKey.has(keyOf(e)))
    .map((e) => ({ group: groupOf(e), ...lane(e, byKey.get(keyOf(e)), last) }));
  for (const [name, rows] of Map.groupBy(encounters, (e) => e.class ?? 'class not given')) {
    const sorted = rows.toSorted((a, b) => (a.time_start ?? '').localeCompare(b.time_start ?? ''));
    const { bars, ticks } = episodesOf(sorted, 0);
    lanes.push({
      group: 'encounters', system: 'encounter', code: name, meaning: `Encounter: ${name}`, class: 'encounter',
      bars, ticks: ticks.map((date) => ({ date, flag: null })), undated: rows.filter((r) => !r.time_start).length,
      active: rows.some((r) => [r.time_start, r.time_end].some((t) => t && last - dayOf(t) <= RECENT_DAYS * DAY))
        ? `recorded in the last ${RECENT_DAYS} days of the record` : null,
    });
  }
  const first = (l) => [...l.bars.map((b) => b.start), ...l.ticks.map((t) => t.date)].sort()[0] ?? '9999';
  return {
    gapDays: GAP_DAYS, recentDays: RECENT_DAYS,
    groups: GROUPS.map(([key, title]) => ({
      key, title, lanes: lanes.filter((l) => l.group === key).map(({ group: _group, ...rest }) => rest)
        .sort((a, b) => first(a).localeCompare(first(b))),
    })).filter((g) => g.lanes.length),
  };
}

module.exports = { ganttOf, RECENT_DAYS };
