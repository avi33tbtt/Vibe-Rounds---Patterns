// One lab in two groups, for box plots (plan section 11). Each patient gives one value per unit, their median,
// so frequent testing does not weigh more. Units are never mixed or converted (ND-6).
const LEAST = 20; // demo rule (ND-6): fewer patients than this give no box (ND-2)

// Nearest rank.
const at = (sorted, p) => sorted[Math.max(0, Math.ceil(p * sorted.length) - 1)];
const sorted = (values) => [...values].sort((a, b) => a - b);

const startLabGroups = () => ({ units: {} });

// byPatient: Map(patient -> { group: 0 or 1, rows of { value, unit } }).
function addLabGroups(state, byPatient) {
  for (const { group, rows } of byPatient.values()) {
    for (const [unit, mine] of Map.groupBy(rows, (r) => r.unit ?? '')) {
      state.units[unit] ??= [[], []];
      state.units[unit][group].push(at(sorted(mine.map((r) => r.value)), 0.5));
    }
  }
  return state;
}

// The 10th and 90th percentiles end the whiskers, so no single highest or lowest value is drawn. A unit with
// no group large enough is left out and only counted.
function finishLabGroups({ units }) {
  const box = (values) => {
    if (values.length < LEAST) return { patients: `<${LEAST}`, box: null };
    const all = sorted(values);
    const [low, q1, median, q3, high] = [0.1, 0.25, 0.5, 0.75, 0.9].map((p) => at(all, p));
    return { patients: all.length, box: { low, q1, median, q3, high } };
  };
  const found = Object.entries(units).sort(([a], [b]) => a.localeCompare(b))
    .map(([unit, groups]) => ({ unit: unit || null, groups: groups.map(box) }));
  const shown = found.filter((u) => u.groups.some((g) => g.box));
  return { units: shown, hidden: found.length - shown.length };
}

module.exports = { startLabGroups, addLabGroups, finishLabGroups };
