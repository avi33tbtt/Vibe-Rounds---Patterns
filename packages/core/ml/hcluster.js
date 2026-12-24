// Average-linkage clustering of patients on the Jaccard distance of their code sets (row P29.3a), by the
// nearest-neighbour chain. Time and memory grow with the square of the patients, so a seeded sample stands for a
// large batch.
const { random } = require('./random.js');

const MOST_PATIENTS = 1500; // a guard on time and memory

function distance(a, b) {
  let both = 0;
  for (const code of a) if (b.has(code)) both += 1;
  const any = a.size + b.size - both;
  return any ? 1 - both / any : 0;
}

// sets: Map(patient -> codes). Returns { groups: [[patient]], largest first, sampled }.
function cluster(sets, { groups = 5, seed = 1 } = {}) {
  let ids = [...sets.keys()].sort();
  const sampled = ids.length > MOST_PATIENTS;
  if (sampled) {
    const next = random(seed);
    ids = ids.map((id) => [next(), id]).sort(([a], [b]) => a - b).slice(0, MOST_PATIENTS).map(([, id]) => id);
  }
  const codes = ids.map((id) => new Set(sets.get(id)));
  const d = codes.map((a) => Float64Array.from(codes, (b) => distance(a, b)));
  const size = ids.map(() => 1);
  const alive = new Set(ids.keys());
  const merges = [];
  const chain = [];
  while (alive.size > 1) {
    if (!chain.length) chain.push(alive.values().next().value);
    const top = chain.at(-1);
    let best = chain.at(-2);
    for (const other of alive) {
      if (other !== top && (best === undefined || d[top][other] < d[top][best])) best = other;
    }
    if (best !== chain.at(-2)) {
      chain.push(best);
      continue;
    }
    chain.length -= 2;
    merges.push([top, best, d[top][best]]);
    for (const other of alive) {
      if (other === top || other === best) continue;
      const mean = (size[top] * d[top][other] + size[best] * d[best][other]) / (size[top] + size[best]);
      d[top][other] = mean;
      d[other][top] = mean;
    }
    size[top] += size[best];
    alive.delete(best);
  }
  // Cut the tree: apply the closest merges until the asked number of groups is left.
  const parent = ids.map((_, i) => i);
  const root = (i) => (parent[i] === i ? i : (parent[i] = root(parent[i])));
  merges.sort((a, b) => a[2] - b[2]).slice(0, Math.max(0, ids.length - groups))
    .forEach(([a, b]) => { parent[root(b)] = root(a); });
  const found = [...Map.groupBy(ids.keys(), root).values()].map((list) => list.map((i) => ids[i]));
  return { groups: found.sort((a, b) => b.length - a.length || a[0].localeCompare(b[0])), sampled };
}

module.exports = { cluster };
