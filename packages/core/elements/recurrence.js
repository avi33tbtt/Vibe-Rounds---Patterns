// Whether one element is recorded again after a gap (plan section 11). Only day-dated records of the same date
// kind are compared (ND-5). No later record is not proof the thing ended or did not come back (ND-17).
const KINDS = ['onset', 'effective', 'encounter', 'recorded'];
const GAP_DAYS = 30; // demo rule (ND-6): a gap this long counts as recorded again

const STATES = ['within365', 'later', 'closeOnly', 'oneDay', 'unknown'];
const startRecurrence = () => Object.fromEntries(STATES.map((s) => [s, 0]));

// byPatient: Map(patient -> rows of this element: { timeKind, day }), day null when not known to the day.
function addRecurrence(counts, byPatient) {
  for (const rows of byPatient.values()) {
    const kind = KINDS.find((k) => rows.some((r) => r.timeKind === k && r.day));
    if (!kind) {
      counts.unknown += 1;
      continue;
    }
    const days = [...new Set(rows.filter((r) => r.timeKind === kind && r.day).map((r) => r.day))].sort();
    const gaps = days.slice(1).map((day, i) => (Date.parse(day) - Date.parse(days[i])) / 86400000);
    const first = gaps.find((g) => g >= GAP_DAYS);
    if (first !== undefined) counts[first < 365 ? 'within365' : 'later'] += 1;
    else counts[gaps.length ? 'closeOnly' : 'oneDay'] += 1;
  }
  return counts;
}

// Groups of 1 to 4 are hidden; if the hidden add up to under 5, the next smallest goes too (ND-2).
// open: nothing hidden, for the owner who asked (ND-57).
function finishRecurrence(counts, open = false) {
  const total = STATES.reduce((n, s) => n + counts[s], 0);
  if (open) return { total, states: { ...counts } };
  if (total < 5) return { total: '<5', states: null };
  const order = STATES.filter((s) => counts[s]).sort((a, b) => counts[a] - counts[b]);
  let cut = order.filter((s) => counts[s] < 5).length;
  const sum = () => order.slice(0, cut).reduce((n, s) => n + counts[s], 0);
  while (cut > 0 && cut < order.length && sum() < 5) cut += 1;
  const hidden = new Set(order.slice(0, cut));
  return { total, states: Object.fromEntries(STATES.map((s) => [s, hidden.has(s) ? null : counts[s]])) };
}

module.exports = { startRecurrence, addRecurrence, finishRecurrence };
