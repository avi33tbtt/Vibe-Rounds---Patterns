// How many encounters each patient has recorded (plan section 11). No encounter recorded is not proof of none
// (ND-17).
const BANDS = ['none', 'one', 'few', 'several', 'many'];
const bandOf = (n) => (n === 0 ? 'none' : n === 1 ? 'one' : n < 4 ? 'few' : n < 10 ? 'several' : 'many');

const startEncounters = () => Object.fromEntries(BANDS.map((b) => [b, 0]));

// perPatient: the number of encounters of each patient, 0 included.
function addEncounters(counts, perPatient) {
  for (const n of perPatient) counts[bandOf(n)] += 1;
  return counts;
}

// Bands of 1 to 4 patients are hidden; if the hidden add up to under 5, the next smallest goes too (ND-2).
// open keeps every count, for the owner's own session only (ND-57).
function finishEncounters(counts, open) {
  const total = BANDS.reduce((n, b) => n + counts[b], 0);
  if (open) return { total, bands: { ...counts } };
  if (total < 5) return { total: '<5', bands: null };
  const order = BANDS.filter((b) => counts[b]).sort((a, b) => counts[a] - counts[b]);
  let cut = order.filter((b) => counts[b] < 5).length;
  const sum = () => order.slice(0, cut).reduce((n, b) => n + counts[b], 0);
  while (cut > 0 && cut < order.length && sum() < 5) cut += 1;
  const hidden = new Set(order.slice(0, cut));
  return { total, bands: Object.fromEntries(BANDS.map((b) => [b, hidden.has(b) ? null : counts[b]])) };
}

module.exports = { startEncounters, addEncounters, finishEncounters };
