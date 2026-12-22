// The paths patients took after a step (plan section 16, row P14.4). Pure.
// A path goes day by day: each level is the set of elements recorded on the next later day, within the window of
// the one before. It shows order in these records, not a cause (ND-1).
const DAY = 86400000;
const MOST_DEPTH = 3; // levels after the step, a demo value (ND-6)
const SMALL = 5;
const END = { none: 'nothing more recorded', short: 'insufficient follow-up', unknown: 'unknown' };

const dayOf = (time) => (time?.length >= 10 ? time.slice(0, 10) : null);
const daysFrom = (from, to) => (Date.parse(to) - Date.parse(from)) / DAY;

// from: the time the step was reached. records: { element key: every start time }. Returns { keys, end }: keys holds
// one sorted list of element keys per level; end says why the path stopped, or null at the deepest level.
// An undated record could be the next one, so it ends the path as "unknown" (ND-17).
function pathAfter({ from, records, lastSeen }, { windowDays, minFollowUpDays }) {
  const found = Object.entries(records).flatMap(([key, times]) => times.map((time) => ({ key, day: dayOf(time) })));
  let previous = dayOf(from);
  if (!previous || found.some((r) => !r.day)) return { keys: [], end: END.unknown };
  const keys = [];
  while (keys.length < MOST_DEPTH) {
    const later = found.filter((r) => r.day > previous && daysFrom(previous, r.day) <= windowDays);
    if (!later.length) {
      const seen = dayOf(lastSeen);
      if (!seen) return { keys, end: END.unknown };
      return { keys, end: daysFrom(previous, seen) < minFollowUpDays ? END.short : END.none };
    }
    [previous] = later.map((r) => r.day).sort();
    keys.push([...new Set(later.filter((r) => r.day === previous).map((r) => r.key))].sort());
  }
  return { keys, end: null };
}

// One more path in the tally: a node is { patients, ends: { state: n }, next: { keys as text: node } }.
function addPath(node, { keys, end }) {
  node.patients += 1;
  const [first, ...rest] = keys;
  if (!first) {
    if (end) node.ends[end] = (node.ends[end] ?? 0) + 1;
    return node;
  }
  const name = JSON.stringify(first);
  addPath(node.next[name] ??= startTree(), { keys: rest, end });
  return node;
}

const startTree = () => ({ patients: 0, ends: {}, next: {} });

// Safe to show (ND-2). The parts of a node add up to it, so what is not listed must be 0 or 5 or more: smaller
// parts are pooled, and the smallest listed ones join them until the pool is safe.
function maskTree(node) {
  if (node.patients < SMALL) return { patients: '<5', branches: [], ends: [], other: null };
  const parts = [
    ...Object.entries(node.next).map(([name, child]) => ({ name, patients: child.patients, child })),
    ...Object.entries(node.ends).map(([end, patients]) => ({ end, patients })),
  ].sort((a, b) => b.patients - a.patients || String(a.name ?? a.end).localeCompare(String(b.name ?? b.end)));
  // Past the deepest level there are no parts, and nothing to pool.
  if (!parts.length) return { patients: node.patients, branches: [], ends: [], other: 0 };
  const shown = parts.filter((p) => p.patients >= SMALL);
  const total = (list) => list.reduce((sum, p) => sum + p.patients, 0);
  const whole = total(parts);
  while (shown.length && whole - total(shown) > 0 && whole - total(shown) < SMALL) shown.pop();
  return {
    patients: node.patients,
    branches: shown.filter((p) => p.child).map((p) => ({ elements: JSON.parse(p.name), ...maskTree(p.child) })),
    ends: shown.filter((p) => !p.child).map(({ end, patients }) => ({ end, patients })),
    other: whole - total(shown),
  };
}

module.exports = { pathAfter, startTree, addPath, maskTree, MOST_DEPTH };
