// Two groups built from two elements: patients with one and not the other (plan section 11). Every other
// element's share in each group, with a 95% Wilson interval. Crude figures, no p-values, no cause (ND-1).
const { wilson } = require('../patterns/statistics.js');
const { maskSmall } = require('./small-cells.js');

const keyOf = ({ system, code }) => `${system}|${code}`;
const shown = (patients) => maskSmall({ patients }).patients;

const startComparison = () => ({ sizes: [0, 0], both: 0, others: new Map() });

// byPatient: Map(patient -> rows with system and code). Patients with both elements are in neither group.
function addComparison(comparison, byPatient, [first, second]) {
  for (const rows of byPatient.values()) {
    const mine = new Map(rows.map((r) => [keyOf(r), r]));
    const has = [mine.delete(keyOf(first)), mine.delete(keyOf(second))];
    if (has[0] && has[1]) comparison.both += 1;
    if (has[0] === has[1]) continue;
    const group = has[0] ? 0 : 1;
    comparison.sizes[group] += 1;
    for (const [key, { system, code }] of mine) {
      const other = comparison.others.get(key) ?? { system, code, counts: [0, 0] };
      other.counts[group] += 1;
      comparison.others.set(key, other);
    }
  }
  return comparison;
}

// A share is hidden when its count, or the rest of its group, is 1 to 4 (ND-2).
const small = (v) => v > 0 && v < 5;

// open is for the owner's own screen only (ND-57): the true figures, marked where they would be hidden.
function part(x, n, open) {
  if (open) {
    const marked = n < 5 || small(x) || small(n - x);
    return { patients: x, share: n ? x / n : null, interval: n ? wilson(x, n) : null, ...(marked && { small: true }) };
  }
  if (n < 5) return { patients: '<5', share: null, interval: null };
  if (small(x) || small(n - x)) return { patients: small(x) ? '<5' : 'Hidden', share: null, interval: null };
  return { patients: x, share: x / n, interval: wilson(x, n) };
}

// Sorted by code. A small group gives no element rows at all.
function finishComparison({ sizes, both, others }, open) {
  const enough = open || sizes.every((n) => n >= 5);
  return {
    ...(open && { open: true }),
    sizes: open ? [...sizes] : sizes.map(shown),
    both: open ? both : shown(both),
    compared: enough ? others.size : 0,
    elements: !enough ? [] : [...others].sort(([a], [b]) => a.localeCompare(b))
      .map(([, { system, code, counts }]) => ({ system, code, groups: counts.map((x, i) => part(x, sizes[i], open)) })),
  };
}

// Links of a third element: within each group, among patients who also have it, the share with each other
// element, beside the whole group's share. A base that would reveal 1 to 4 patients by subtraction is hidden.
const HIDDEN = { patients: 'Hidden', share: null, interval: null };

function finishWithin(within, overall, third, open) {
  const inside = finishComparison(within, open);
  const sizesSafe = overall.sizes.every((n, i) => !small(n - within.sizes[i]));
  return {
    ...inside,
    elements: inside.elements.filter((e) => keyOf(e) !== keyOf(third)).map((e) => ({
      ...e,
      base: overall.others.get(keyOf(e)).counts.map((x, i) => {
        const rest = x - within.others.get(keyOf(e)).counts[i];
        const without = overall.sizes[i] - x - (within.sizes[i] - (x - rest));
        const safe = sizesSafe && !small(rest) && !small(without);
        if (safe) return part(x, overall.sizes[i], open);
        return open ? { ...part(x, overall.sizes[i], true), small: true } : HIDDEN;
      }),
    })),
  };
}

module.exports = { startComparison, addComparison, finishComparison, finishWithin };
