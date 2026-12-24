// A simple proportional-hazards check (row P28.3b): does a covariate's Schoenfeld residual drift with time?
// Per covariate, the correlation of the residual with the rank of the outcome time, and its two-sided p by the
// Fisher z approximation. It is a screen, not the Grambsch-Therneau test.
const { erfc } = require('./logrank.js');

// rows as cox() takes them; coefficients as it returns them.
function checkProportional(rows, coefficients) {
  const size = coefficients.length;
  let s0 = 0;
  const s1 = Array(size).fill(0);
  const found = []; // [time, residuals] per outcome, latest first
  const times = Map.groupBy([...rows].sort((a, b) => b.days - a.days), (r) => r.days);
  for (const [day, here] of times) {
    for (const { x } of here) {
      const risk = Math.exp(x.reduce((sum, v, i) => sum + v * coefficients[i], 0));
      s0 += risk;
      for (let i = 0; i < size; i += 1) s1[i] += risk * x[i];
    }
    const mean = s1.map((v) => v / s0);
    for (const row of here) if (row.event) found.push([day, row.x.map((v, i) => v - mean[i])]);
  }
  // Ranks, tied times sharing the middle rank.
  const rank = new Map();
  let at = 0;
  for (const [day, here] of [...Map.groupBy(found, ([d]) => d)].sort(([a], [b]) => a - b)) {
    rank.set(day, at + (here.length + 1) / 2);
    at += here.length;
  }
  return coefficients.map((_, i) => {
    const pairs = found.map(([day, r]) => [rank.get(day), r[i]]);
    const n = pairs.length;
    const mean = [0, 1].map((k) => pairs.reduce((sum, p) => sum + p[k], 0) / n);
    let [xx, yy, xy] = [0, 0, 0];
    for (const [a, b] of pairs) {
      xx += (a - mean[0]) ** 2;
      yy += (b - mean[1]) ** 2;
      xy += (a - mean[0]) * (b - mean[1]);
    }
    if (n < 4 || !xx || !yy) return { correlation: null, p: null };
    const correlation = xy / Math.sqrt(xx * yy);
    const z = Math.abs(Math.atanh(Math.max(-0.999999, Math.min(0.999999, correlation)))) * Math.sqrt(n - 3);
    return { correlation, p: erfc(z / Math.SQRT2) };
  });
}

module.exports = { checkProportional };
