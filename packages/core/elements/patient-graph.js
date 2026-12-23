// One patient's elements and how they are connected (plan section 20, ND-51): by their first dates, or by what
// the source file states, or by the owner-approved monitoring list. Every edge says which. Order and connection are not cause (ND-1). Pure.
const { DEFAULT_DIAGNOSIS_CLASSES } = require('./classify.js');

// Which time kind counts, in order of preference. The kind used is named on the node (ND-5).
const KINDS = ['onset', 'effective', 'encounter', 'recorded'];
const keyOf = ({ system, code }) => `${system}|${code}`;

// Which tests monitor which conditions: the list of ND-53, demo content, not clinically reviewed (ND-6).
// SNOMED CT condition -> LOINC tests, exact codes only. Changing it needs a new decision.
const SNOMED = 'http://snomed.info/sct';
const LOINC = 'http://loinc.org';
const MONITORS = {
  44054006: ['4548-4'], 46635009: ['4548-4'], 55822004: ['18262-6', '13457-7'], 271737000: ['718-7'],
  709044004: ['2160-0'],
};

// Condition to test, where the patient has both. It does not say the test was done for that reason, and dates
// play no part, so elements without a full date are joined too.
function monitoredEdges(nodes) {
  const ids = new Set(nodes.filter((n) => n.identified).map((n) => n.id));
  return nodes.filter((n) => n.identified && n.condition && n.system === SNOMED && Object.hasOwn(MONITORS, n.code))
    .flatMap((n) => MONITORS[n.code].map((code) => `${LOINC}|${code}`).filter((to) => ids.has(to))
      .map((to) => ({ from: n.id, to, type: 'monitored by', source: 'owner-approved list (demo)' })));
}

// How a link is known, strongest first (ND-54): 1 recorded reason, 2 monitoring list, 3 same encounter, 4 first
// records within the window, 5 further apart. A level is not importance or cause. The window is a demo value (ND-6).
const LEVELS = { reason: 1, 'monitored by': 2, 'same encounter': 3 };
const WINDOW_DAYS = 30;

// One line per pair: its strongest link, with every link of the pair in sources and the days between first records.
function onePerPair(nodes, edges) {
  const byId = new Map(nodes.map((n) => [n.id, n]));
  const between = ({ from, to }) => {
    const [a, b] = [byId.get(from).day, byId.get(to).day];
    return a && b ? Math.abs(Date.parse(b) - Date.parse(a)) / 86400000 : null;
  };
  return [...Map.groupBy(edges, (e) => JSON.stringify([e.from, e.to].sort())).values()].map((mine) => {
    const gap = between(mine[0]);
    const levelOf = (e) => LEVELS[e.type] ?? (gap <= WINDOW_DAYS ? 4 : 5);
    const sources = mine.toSorted((a, b) => levelOf(a) - levelOf(b));
    return { ...sources[0], level: levelOf(sources[0]), gap, sources };
  }).sort((a, b) => a.level - b.level);
}

// The first full day of one element. A month or a year cannot be ordered by day, so it is not used (ND-17).
function firstDay(points) {
  const dated = points.filter((p) => p.time_start?.length >= 10).sort((a, b) => a.time_start.localeCompare(b.time_start));
  const found = KINDS.map((kind) => dated.find((p) => p.time_kind === kind)).find(Boolean);
  return found ? { day: found.time_start.slice(0, 10), timeKind: found.time_kind } : { day: null, timeKind: null };
}

// elements: as readElements gives them for one patient. points: that patient's data points.
// Edges join a condition to another element with a name (R5). "same day" has no direction; "before" runs from
// the earlier to the later. A treatment first recorded before a condition is background: it is marked once on
// its node and not joined to that condition (ND-20).
// links: what the source states, { type: 'reason', from, to } or { type: 'encounter', from, encounter }, from
// and to being element ids. No link does not mean "not treated" (ND-17).
function patientGraph(elements, points, links = []) {
  const byElement = Map.groupBy(points, keyOf);
  const nodes = elements.map((e) => ({
    id: keyOf(e), system: e.system, code: e.code, meaning: e.meaning, class: e.class, kind: e.kind,
    identified: e.identified, condition: DEFAULT_DIAGNOSIS_CLASSES.includes(e.class),
    ...firstDay(byElement.get(keyOf(e)) ?? []), background: false,
  })).sort((a, b) => (a.day ?? '9999').localeCompare(b.day ?? '9999') || a.id.localeCompare(b.id));
  const usable = nodes.filter((n) => n.day && n.identified);
  const edges = [];
  // usable is oldest first, so a is never later than b.
  usable.forEach((a, i) => {
    for (const b of usable.slice(i + 1)) {
      if (!a.condition && !b.condition) continue;
      if (a.day === b.day) edges.push({ from: a.id, to: b.id, type: 'same day', source: 'computed from dates' });
      else if (a.kind === 'treatment' && b.condition) a.background = true;
      else edges.push({ from: a.id, to: b.id, type: 'before', source: 'computed from dates' });
    }
  });
  const recorded = recordedEdges(new Map(nodes.filter((n) => n.identified).map((n) => [n.id, n])), links);
  return {
    nodes, edges: onePerPair(nodes, [...edges, ...recorded.edges, ...monitoredEdges(nodes)]), undated: nodes.filter((n) => !n.day).length,
    reasonsNotShown: recorded.notShown,
  };
}

// Edges from the source's own statements. A reason edge runs from what was done to why. Two elements share an
// encounter edge when records of both name the same one and at least one is a condition. A reason that is not an
// element here (another class, no name, or a code never recorded) is counted, not dropped silently.
function recordedEdges(byId, links) {
  const found = new Map();
  const notShown = new Set();
  const add = (from, to, type) => found.set(JSON.stringify([type, from, to]),
    { from, to, type, source: 'recorded in the source file' });
  for (const { from, to } of links.filter((l) => l.type === 'reason')) {
    if (byId.has(from) && byId.has(to) && from !== to) add(from, to, 'reason');
    else if (byId.has(from) && from !== to) notShown.add(JSON.stringify([from, to]));
  }
  const visits = Map.groupBy(links.filter((l) => l.type === 'encounter' && byId.has(l.from)), (l) => l.encounter);
  for (const mine of visits.values()) {
    const ids = [...new Set(mine.map((l) => l.from))].sort();
    ids.forEach((a, i) => {
      for (const b of ids.slice(i + 1)) if (byId.get(a).condition || byId.get(b).condition) add(a, b, 'same encounter');
    });
  }
  return { edges: [...found.values()], notShown: notShown.size };
}

module.exports = { patientGraph };
