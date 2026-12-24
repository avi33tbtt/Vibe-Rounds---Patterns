// Gradient boosting of small trees on yes/no features, logistic loss (row P31.5a). Depth 2, so it can use two
// records together, which logistic regression here cannot. Nothing is random. Research only (ND-65).
const { sigmoid } = require('./logistic.js');

const LEAST_LEAF = 10; // demo value (ND-6)

// One Newton step for a leaf.
const value = (rows) => rows.reduce((s, r) => s + r.gradient, 0) / (rows.reduce((s, r) => s + r.curve, 0) + 1);

function grow(rows, depth) {
  const all = rows.reduce((s, r) => [s[0] + r.gradient, s[1] + r.curve], [0, 0]);
  const gain = (g, h) => (g * g) / (h + 1);
  let best;
  for (let f = 0; depth && f < (rows[0]?.x.length ?? 0); f += 1) {
    let g = 0;
    let h = 0;
    let n = 0;
    for (const r of rows) {
      if (!r.x[f]) continue;
      g += r.gradient;
      h += r.curve;
      n += 1;
    }
    if (n < LEAST_LEAF || rows.length - n < LEAST_LEAF) continue;
    const better = gain(g, h) + gain(all[0] - g, all[1] - h) - gain(...all);
    if (!best || better > best.better) best = { f, better };
  }
  if (!best || best.better <= 1e-9) return { value: value(rows) };
  return {
    f: best.f,
    yes: grow(rows.filter((r) => r.x[best.f]), depth - 1),
    no: grow(rows.filter((r) => !r.x[best.f]), depth - 1),
  };
}

const walk = (tree, x) => (tree.value !== undefined ? tree.value : walk(x[tree.f] ? tree.yes : tree.no, x));

// rows: [{ x: [0 or 1], y: boolean }].
function fitBoost(rows, { rounds = 100, rate = 0.1 } = {}) {
  const share = rows.filter((r) => r.y).length / rows.length;
  const start = Math.log(share / (1 - share));
  const at = rows.map(() => start);
  const trees = [];
  for (let round = 0; round < rounds; round += 1) {
    const work = rows.map((r, i) => {
      const p = sigmoid(at[i]);
      return { x: r.x, gradient: (r.y ? 1 : 0) - p, curve: p * (1 - p) };
    });
    const tree = grow(work, 2);
    trees.push(tree);
    rows.forEach((r, i) => { at[i] += rate * walk(tree, r.x); });
  }
  return { start, rate, trees };
}

const predictBoost = ({ start, rate, trees }, x) => sigmoid(trees.reduce((sum, t) => sum + rate * walk(t, x), start));

module.exports = { fitBoost, predictBoost };
