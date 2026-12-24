// Patients alike by TF-IDF cosine on code sets (row P30.1a): a code that few patients have counts for more than a
// common one. A code counts once per patient. Each match says which shared codes made up its score.
const MOST = 10; // Demo value (ND-6).

// sets: Map(patient -> codes), the chosen patient's own included.
function weightedMatches(sets, chosen) {
  const having = new Map();
  for (const codes of sets.values()) for (const code of new Set(codes)) having.set(code, (having.get(code) ?? 0) + 1);
  // Smoothed, so a code every patient has still counts a little.
  const weight = (code) => Math.log((1 + sets.size) / (1 + having.get(code))) + 1;
  const length = (codes) => Math.hypot(...codes.map(weight));
  const mine = new Set(sets.get(chosen));
  const found = [];
  for (const [patient, codes] of sets) {
    if (patient === chosen) continue;
    const theirs = [...new Set(codes)];
    const shared = theirs.filter((code) => mine.has(code));
    if (!shared.length) continue;
    const scale = length(theirs) * length([...mine]);
    const parts = shared.map((code) => ({ code, part: weight(code) ** 2 / scale }))
      .sort((a, b) => b.part - a.part || a.code.localeCompare(b.code));
    found.push({ patient, score: parts.reduce((sum, p) => sum + p.part, 0), parts });
  }
  return found.sort((a, b) => b.score - a.score || a.patient.localeCompare(b.patient)).slice(0, MOST);
}

module.exports = { weightedMatches };
