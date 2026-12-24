// One lab across all patients (plan section 11). Each patient gives their median per unit; units are never
// mixed (ND-6). Bin edges are percentiles, with open ends, so no highest or lowest value is shown.
const LEAST = 20; // demo rule (ND-6)

const at = (sorted, p) => sorted[Math.max(0, Math.ceil(p * sorted.length) - 1)];
const sorted = (values) => [...values].sort((a, b) => a - b);
const binOf = (edges, value) => edges.filter((e) => value >= e).length;

const startSpread = () => ({ units: {} });

// byPatient: Map(patient -> rows of { value, unit }).
function addSpread(state, byPatient) {
  for (const rows of byPatient.values()) {
    for (const [unit, mine] of Map.groupBy(rows, (r) => r.unit ?? '')) {
      (state.units[unit] ??= []).push(at(sorted(mine.map((r) => r.value)), 0.5));
    }
  }
  return state;
}

// Bins of 1 to 4 are hidden (null); if the hidden add up to under 5, the next smallest goes too (ND-2).
function mask(counts) {
  const order = counts.map((n, i) => [n, i]).filter(([n]) => n).sort((a, b) => a[0] - b[0]);
  let cut = order.filter(([n]) => n < 5).length;
  const sum = () => order.slice(0, cut).reduce((total, [n]) => total + n, 0);
  while (cut > 0 && cut < order.length && sum() < 5) cut += 1;
  const hidden = new Set(order.slice(0, cut).map(([, i]) => i));
  return counts.map((n, i) => (hidden.has(i) ? null : n));
}

// Seven edges evenly from the 10th to the 90th percentile. open: small bins kept, for the owner who asked (ND-57).
function histogram(values, open) {
  const all = sorted(values);
  const [low, high] = [at(all, 0.1), at(all, 0.9)];
  const edges = [...new Set(Array.from({ length: 7 }, (_, i) => Number((low + ((high - low) * i) / 6).toPrecision(4))))];
  const counts = Array(edges.length + 1).fill(0);
  for (const v of all) counts[binOf(edges, v)] += 1;
  return { patients: all.length, edges, counts: open ? counts : mask(counts) };
}

function finishSpread({ units }, open = false) {
  const found = Object.entries(units).sort(([a], [b]) => a.localeCompare(b));
  const shown = found.filter(([, v]) => v.length >= LEAST).map(([unit, v]) => ({ unit: unit || null, ...histogram(v, open) }));
  return { units: shown, hidden: found.length - shown.length };
}

module.exports = { LEAST, at, sorted, binOf, mask, startSpread, addSpread, finishSpread };
