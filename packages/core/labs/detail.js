// One lab element across a batch (plan section 11): values per unit, never mixed or converted, and flags from
// the source only (ND-6). A group under 5 patients gives no numbers (ND-2).
const { flagOf } = require('./flag.js');

const patientsIn = (rows) => new Set(rows.map((r) => r.patient)).size;

// Nearest-rank percentile. The 5th and 95th are shown in place of the single lowest and highest values.
const at = (sorted, p) => sorted[Math.max(0, Math.ceil(p * sorted.length) - 1)];

// records: [{ patient, value, unit, flag }], numeric values only.
function labDetail(records) {
  return [...Map.groupBy(records, (r) => r.unit ?? null)].sort(([a], [b]) => String(a).localeCompare(String(b)))
    .map(([unit, rows]) => {
      const patients = patientsIn(rows);
      if (patients < 5) return { unit, patients: '<5', records: null, spread: null, flags: null };
      const values = rows.map((r) => r.value).sort((a, b) => a - b);
      const groups = [...Map.groupBy(rows, (r) => {
        const { source, flag } = flagOf(r.value, r.unit, r.flag ?? {});
        return JSON.stringify([source, flag]);
      })].sort(([a], [b]) => a.localeCompare(b)).map(([id, found]) => {
        const [source, flag] = JSON.parse(id);
        return { source, flag, records: found.length, patients: patientsIn(found) };
      });
      // Flag counts add up to the unit's records, so one small group hides them all.
      return {
        unit, patients, records: rows.length,
        spread: { low: at(values, 0.05), median: at(values, 0.5), high: at(values, 0.95) },
        flags: groups.some((g) => g.patients < 5) ? null : groups,
      };
    });
}

module.exports = { labDetail };
