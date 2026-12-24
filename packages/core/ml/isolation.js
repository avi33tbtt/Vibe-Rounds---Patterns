// Isolation forest over code sets, from a fixed seed (row P31.1b): a patient who is cut off from the others by
// few yes/no questions about codes is unusual. A high score is a thing to check, never an error (ND-63).
const { random } = require('./random.js');

// The mean depth of a failed search in a binary tree of n points, used to level the path lengths.
const usual = (n) => (n <= 1 ? 0 : 2 * (Math.log(n - 1) + 0.5772156649) - (2 * (n - 1)) / n);

function grow(points, depth, limit, next) {
  if (points.length <= 1 || depth >= limit) return { size: points.length };
  // Only a code that some have and some lack can split.
  const counts = new Map();
  for (const codes of points) for (const code of codes) counts.set(code, (counts.get(code) ?? 0) + 1);
  const open = [...counts].filter(([, n]) => n < points.length).map(([code]) => code).sort();
  if (!open.length) return { size: points.length };
  const code = open[Math.floor(next() * open.length)];
  return {
    code,
    yes: grow(points.filter((p) => p.has(code)), depth + 1, limit, next),
    no: grow(points.filter((p) => !p.has(code)), depth + 1, limit, next),
  };
}

// sets: Map(patient -> codes). Returns Map(patient -> score from 0 to 1; above about 0.6 stands apart).
function isolationScores(sets, { trees = 100, sample = 256, seed = 1 } = {}) {
  const next = random(seed);
  const points = [...sets.keys()].sort().map((id) => [id, new Set(sets.get(id))]);
  if (points.length < 2) return new Map();
  const size = Math.min(sample, points.length);
  const limit = Math.ceil(Math.log2(size));
  const total = new Array(points.length).fill(0);
  const pool = points.map(([, codes]) => codes);
  for (let t = 0; t < trees; t += 1) {
    for (let i = 0; i < size; i += 1) {
      const j = i + Math.floor(next() * (pool.length - i));
      [pool[i], pool[j]] = [pool[j], pool[i]];
    }
    const tree = grow(pool.slice(0, size), 0, limit, next);
    points.forEach(([, codes], i) => {
      let node = tree;
      let depth = 0;
      for (; node.code !== undefined; depth += 1) node = codes.has(node.code) ? node.yes : node.no;
      total[i] += depth + usual(node.size);
    });
  }
  return new Map(points.map(([id], i) => [id, 2 ** (-total[i] / trees / usual(size))]));
}

module.exports = { isolationScores };
