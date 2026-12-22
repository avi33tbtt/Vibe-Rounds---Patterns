// One element's numeric results across patients (row P12.18b). Units are never mixed or converted, and high
// or low comes only from the source's flag or stored range (ND-6). Pure.
const { flagOf } = require('../labs/flag.js');
const { at, sorted } = require('../labs/spread.js');

const SMALL = 5;
const LEAST = 20; // patients needed for a spread, a demo value (ND-6)
const HIGH = ['H', 'HH', 'HU', 'high'];
const LOW = ['L', 'LL', 'LU', 'low'];
const NORMAL = ['N', 'within range'];

const startValues = () => ({ units: {}, judged: 0, above: 0, below: 0 });

// byPatient: Map(patient -> rows of { value, unit, flag }).
function addValues(state, byPatient) {
  for (const rows of byPatient.values()) {
    // A result with no number can still carry a flag; only numbers have a spread.
    for (const [unit, mine] of Map.groupBy(rows.filter((r) => Number.isFinite(r.value)), (r) => r.unit ?? '')) {
      (state.units[unit] ??= []).push(at(sorted(mine.map((r) => r.value)), 0.5));
    }
    const flags = rows.map((r) => flagOf(r.value, r.unit, r.flag ?? {}).flag);
    if (flags.some((f) => [...HIGH, ...LOW, ...NORMAL].includes(f))) state.judged += 1;
    if (flags.some((f) => HIGH.includes(f))) state.above += 1;
    if (flags.some((f) => LOW.includes(f))) state.below += 1;
  }
  return state;
}

// ND-2: a count, and what is left of the whole after it, must each be 0 or 5 or more.
const safe = (n, of) => (n === 0 || n >= SMALL) && (of - n === 0 || of - n >= SMALL);

// patients: how many have the element. Each patient gives their median per unit; the ends shown are the 5th
// from each end, so no single patient's lowest or highest value is given.
function finishValues({ units, judged, above, below }, patients) {
  const found = Object.entries(units).sort(([a], [b]) => a.localeCompare(b));
  const shown = found.filter(([, v]) => v.length >= LEAST).map(([unit, v]) => {
    const all = sorted(v);
    return {
      unit: unit || null, patients: safe(all.length, patients) ? all.length : null,
      low: all[SMALL - 1], median: at(all, 0.5), high: all[all.length - SMALL],
    };
  });
  const share = (n) => (safe(n, judged) ? { patients: n, share: n / judged } : { patients: null, share: null });
  return {
    units: shown, hiddenUnits: found.length - shown.length,
    range: judged >= SMALL && safe(judged, patients) ? { judged, above: share(above), below: share(below) } : null,
  };
}

module.exports = { startValues, addValues, finishValues, HIGH, LOW, NORMAL };
