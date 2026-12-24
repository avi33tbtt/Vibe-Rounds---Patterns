// Do the groups come back on random halves of the patients? (row P29.3b). Per group, the best Jaccard overlap
// with a group of the half, averaged over the runs (Hennig's cluster-wise stability).
const { byPatient } = require('./split.js');

const STABLE = 0.75; // a demo cut (ND-6)

// groupsOf(sets) -> [[patient]]. full: its groups for all of sets.
function groupStability(sets, full, groupsOf, { runs = 10, seed = 1 } = {}) {
  const sums = full.map(() => 0);
  const counted = full.map(() => 0);
  for (let run = 0; run < runs; run += 1) {
    const half = new Set(byPatient(sets.keys(), 0.5, seed + run).test);
    const found = groupsOf(new Map([...sets].filter(([id]) => half.has(id)))).map((g) => new Set(g));
    full.forEach((group, i) => {
      const mine = group.filter((id) => half.has(id));
      if (!mine.length) return;
      sums[i] += Math.max(0, ...found.map((other) => {
        const both = mine.filter((id) => other.has(id)).length;
        return both / (mine.length + other.size - both);
      }));
      counted[i] += 1;
    });
  }
  return sums.map((sum, i) => {
    const score = counted[i] ? sum / counted[i] : 0;
    return { score, stable: score >= STABLE };
  });
}

module.exports = { groupStability };
