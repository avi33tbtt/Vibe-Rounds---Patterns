// Groups among the elements linked to one selected element (plan section 11, ND-33). Linked: recorded in a
// larger share of its patients than of all patients. Two of those are joined when, among the selected
// element's patients, at least 5 have both and one raises the other's share. A group is what the joins
// connect; a bridge is a member whose removal splits its group. Cut-offs are demo values (ND-6).
const GAP = 0.1;
const MOST = 12;
const keyOf = ({ system, code }) => `${system}|${code}`;

// found: the masked co-occurrence result of the selected element.
function pickLinked(found) {
  const linked = found.elements.filter((e) => e.share !== null && e.baseRate !== null && e.share - e.baseRate >= GAP - 1e-9)
    .sort((a, b) => (b.share - b.baseRate) - (a.share - a.baseRate) || keyOf(a).localeCompare(keyOf(b)));
  return { linked: linked.slice(0, MOST).map(({ system, code }) => ({ system, code })), available: linked.length };
}

const startPairs = (linked) => ({ selected: 0, single: linked.map(() => 0), pair: linked.map(() => linked.map(() => 0)) });

// byPatient: Map(patient -> rows with system and code).
function addPairs(counts, byPatient, selected, linked) {
  for (const rows of byPatient.values()) {
    const has = new Set(rows.map(keyOf));
    if (!has.has(keyOf(selected))) continue;
    counts.selected += 1;
    const mine = linked.flatMap((e, i) => (has.has(keyOf(e)) ? [i] : []));
    for (const a of mine) {
      counts.single[a] += 1;
      for (const b of mine) counts.pair[a][b] += 1;
    }
  }
  return counts;
}

// The members connected to "from", never passing through "without".
function reach(joined, from, without) {
  const seen = new Set([from]);
  for (const a of seen) for (const b of joined[a]) if (b !== without) seen.add(b);
  return seen;
}

// No counts are given out: a group says only that each join in it has 5 patients or more (ND-2).
function findGroups({ selected, single, pair }, linked) {
  const isJoined = (a, b) => a !== b && pair[a][b] >= 5
    && Math.max(pair[a][b] / single[a] - single[b] / selected, pair[a][b] / single[b] - single[a] / selected) >= GAP - 1e-9;
  const joined = linked.map((_, a) => linked.flatMap((__, b) => (isJoined(a, b) ? [b] : [])));
  const groups = [];
  const placed = new Set();
  linked.forEach((_, start) => {
    if (placed.has(start)) return;
    const members = [...reach(joined, start)];
    members.forEach((m) => placed.add(m));
    groups.push(members.map((m) => {
      const others = members.filter((x) => x !== m);
      return { ...linked[m], bridge: others.length > 1 && reach(joined, others[0], m).size < others.length };
    }));
  });
  const joins = joined.flatMap((others, a) => others.filter((b) => b > a).map((b) => [keyOf(linked[a]), keyOf(linked[b])]));
  return { groups: groups.sort((a, b) => b.length - a.length), joins, pairs: (linked.length * (linked.length - 1)) / 2 };
}

module.exports = { pickLinked, startPairs, addPairs, findGroups };
