// What is recorded in the same patients as one selected element (plan section 11, ND-33).
// Built up one slice of patients at a time, so a job can run it. "Recorded together" says nothing about
// order or cause (ND-1), and an element not recorded is not an element the patient lacks (ND-17).
const { maskSmall } = require('./small-cells.js');

const SMALL_SHOWN = '<5';
const keyOf = ({ system, code }) => `${system}|${code}`;
const shown = (patients) => maskSmall({ patients }).patients;

const startCounts = () => ({ selected: 0, others: new Map() });

// byPatient: Map(patient -> rows with system and code). An element counts once per patient.
function addPatients(counts, byPatient, selected) {
  const wanted = keyOf(selected);
  for (const rows of byPatient.values()) {
    const mine = new Map(rows.map((r) => [keyOf(r), r]));
    const has = mine.delete(wanted);
    if (has) counts.selected += 1;
    for (const [key, { system, code }] of mine) {
      const other = counts.others.get(key) ?? { system, code, patients: 0, both: 0 };
      other.patients += 1;
      if (has) other.both += 1;
      counts.others.set(key, other);
    }
  }
  return counts;
}

// total: every patient in the batch. share: of those with the selected element, the part that also has the
// other one. baseRate: the part of all patients that has the other one. A share or rate built on a hidden
// count is hidden too. Sorted by code, so the order says nothing about hidden numbers. open: nothing hidden, for
// the owner who asked (ND-57).
function finishCounts(counts, total, open = false) {
  const show = open ? (patients) => patients : shown;
  const selected = show(counts.selected);
  const found = [...counts.others].filter(([, o]) => o.both > 0).sort(([a], [b]) => a.localeCompare(b));
  return {
    total: show(total),
    selected,
    compared: counts.others.size,
    elements: found.map(([, { system, code, patients, both }]) => {
      const together = selected === SMALL_SHOWN ? SMALL_SHOWN : show(both);
      return {
        system,
        code,
        patients: show(patients),
        both: together,
        share: together === SMALL_SHOWN ? null : both / counts.selected,
        baseRate: show(patients) === SMALL_SHOWN || show(total) === SMALL_SHOWN ? null : patients / total,
      };
    }),
  };
}

module.exports = { startCounts, addPatients, finishCounts };
