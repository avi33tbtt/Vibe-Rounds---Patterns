// How far apart two timelines are, and which steps go together (row P30.4): a global alignment of steps in order.
// Pairing two steps costs 2 × (1 − Jaccard of their codes), leaving one out costs 1, so steps with nothing in
// common are never paired. Order only: the length of a gap in time plays no part. No model.

function cost(a, b) {
  const shared = a.codes.filter((c) => b.codes.includes(c)).length;
  return shared ? 2 * (1 - shared / new Set([...a.codes, ...b.codes]).size) : Infinity;
}

// first, second: [{ day, codes }] in order. distance: 0 is the same, 1 is nothing in common.
function align(first, second) {
  const table = [...Array(first.length + 1)].map((_, i) => Array.from({ length: second.length + 1 }, (__, j) => i + j));
  for (let i = 1; i <= first.length; i += 1) {
    for (let j = 1; j <= second.length; j += 1) {
      table[i][j] = Math.min(table[i - 1][j - 1] + cost(first[i - 1], second[j - 1]), table[i - 1][j] + 1, table[i][j - 1] + 1);
    }
  }
  const rows = [];
  let i = first.length;
  let j = second.length;
  while (i || j) {
    const a = first[i - 1];
    const b = second[j - 1];
    if (i && j && table[i][j] === table[i - 1][j - 1] + cost(a, b)) {
      rows.push({ a, b, shared: a.codes.filter((c) => b.codes.includes(c)) });
      i -= 1;
      j -= 1;
    } else if (i && table[i][j] === table[i - 1][j] + 1) {
      rows.push({ a, b: null, shared: [] });
      i -= 1;
    } else {
      rows.push({ a: null, b, shared: [] });
      j -= 1;
    }
  }
  const total = first.length + second.length;
  return { distance: total ? table[first.length][second.length] / total : null, rows: rows.reverse() };
}

module.exports = { align };
