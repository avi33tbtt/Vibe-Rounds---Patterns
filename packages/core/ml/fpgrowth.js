// Association rules by FP-Growth (row P29.1). sets: Map(patient -> codes). No order and no cause.
const SMALL = 5;

// Frequent itemsets of up to `size` codes. transactions: [[codes, count]].
function mine(transactions, least, size, suffix, out) {
  const totals = new Map();
  for (const [items, n] of transactions) for (const item of items) totals.set(item, (totals.get(item) ?? 0) + n);
  const order = [...totals].filter(([, n]) => n >= least).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).map(([i]) => i);
  const rank = new Map(order.map((item, i) => [item, i]));
  // The tree: each node's path to the root is a prefix in frequency order.
  const root = { children: new Map() };
  const nodes = new Map(order.map((item) => [item, []]));
  for (const [items, n] of transactions) {
    let at = root;
    for (const item of items.filter((i) => rank.has(i)).sort((a, b) => rank.get(a) - rank.get(b))) {
      let child = at.children.get(item);
      if (!child) {
        child = { item, count: 0, parent: at, children: new Map() };
        at.children.set(item, child);
        nodes.get(item).push(child);
      }
      child.count += n;
      at = child;
    }
  }
  for (const item of order.toReversed()) {
    const found = [...suffix, item].sort();
    out.set(JSON.stringify(found), { items: found, patients: totals.get(item) });
    if (found.length === size) continue;
    const conditional = nodes.get(item).map((node) => {
      const path = [];
      for (let up = node.parent; up.item !== undefined; up = up.parent) path.push(up.item);
      return [path, node.count];
    });
    mine(conditional, least, size, [...suffix, item], out);
  }
}

// Rules "those with `when` also have `then`", with support, confidence and lift, strongest lift first. A rule is
// dropped as redundant when a shorter one with the same `then` is at least as confident.
function associationRules(sets, { least = 10, size = 3, minLift = 1.1, most = 100 } = {}) {
  const found = new Map();
  mine([...sets.values()].map((codes) => [[...new Set(codes)], 1]), Math.max(SMALL, least), size, [], found);
  const count = (items) => found.get(JSON.stringify(items)).patients;
  const total = sets.size;
  const rules = [];
  for (const { items, patients } of found.values()) {
    if (items.length < 2) continue;
    for (const then of items) {
      const when = items.filter((i) => i !== then);
      const confidence = patients / count(when);
      const base = count([then]) / total;
      if (confidence / base >= minLift) rules.push({ when, then, patients, confidence, base, lift: confidence / base });
    }
  }
  const needed = rules.filter((r) => !rules.some((s) => s.then === r.then && s.when.length < r.when.length
    && s.when.every((i) => r.when.includes(i)) && s.confidence >= r.confidence));
  return needed.sort((a, b) => b.lift - a.lift || b.patients - a.patients).slice(0, most);
}

module.exports = { associationRules };
