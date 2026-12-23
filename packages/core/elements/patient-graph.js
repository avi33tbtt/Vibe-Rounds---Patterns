// One patient's elements and how their first dates stand to each other (plan section 20, ND-51). Every edge is
// computed from dates and says so. Order is not cause (ND-1). Pure.
const { DEFAULT_DIAGNOSIS_CLASSES } = require('./classify.js');

// Which time kind counts, in order of preference. The kind used is named on the node (ND-5).
const KINDS = ['onset', 'effective', 'encounter', 'recorded'];
const keyOf = ({ system, code }) => `${system}|${code}`;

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
function patientGraph(elements, points) {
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
  return { nodes, edges, undated: nodes.filter((n) => !n.day).length };
}

module.exports = { patientGraph };
