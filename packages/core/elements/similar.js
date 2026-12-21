// Patients of the same batch whose element codes overlap with one patient's (ND-38). Jaccard: shared codes
// over all codes of the two. Codes only: no timing, values or outcomes. Patient-only, never a population
// finding (ND-19).
const MOST = 10; // Demo value (ND-6).

const keyOf = ({ system, code }) => `${system}|${code}`;

const startSimilar = () => ({ compared: 0, best: [] });

// mine: codes of the chosen patient. byPatient: Map(patient -> rows of { system, code }).
function addSimilar(state, byPatient, mine, chosen) {
  const own = new Set(mine);
  for (const [patient, rows] of byPatient) {
    if (patient === chosen) continue;
    const theirs = new Set(rows.map(keyOf));
    if (!theirs.size) continue;
    state.compared += 1;
    const shared = [...theirs].filter((k) => own.has(k)).sort();
    if (!shared.length) continue;
    state.best.push({ patient, shared, onlyTheirs: theirs.size - shared.length, onlyMine: own.size - shared.length,
      overlap: shared.length / (own.size + theirs.size - shared.length) });
  }
  state.best = state.best.sort((a, b) => b.overlap - a.overlap || a.patient.localeCompare(b.patient)).slice(0, MOST);
  return state;
}

module.exports = { startSimilar, addSimilar };
