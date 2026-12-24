// Records that are unusual together (row P31.1a): for each patient, the pair of their codes seen in far fewer
// patients than the two codes alone would suggest. Unusual is not wrong: it is a thing to check (ND-63).

// sets: Map(patient -> codes). A pair is scored only if at least "expected" patients would have both by chance,
// or every pair of two rare codes would look odd. score: −log2 of seen over expected, so 1 is half as often.
// Returns [{ patient, score, pair: [a, b], seen, expected }], most unusual first, one pair per patient.
function rareCombinations(sets, { expected = 5, least = 1 } = {}) {
  const single = new Map();
  const pairs = new Map();
  const pairsOf = (codes) => {
    const sorted = [...new Set(codes)].sort();
    return sorted.flatMap((a, i) => sorted.slice(i + 1).map((b) => [a, b]));
  };
  for (const codes of sets.values()) {
    for (const code of new Set(codes)) single.set(code, (single.get(code) ?? 0) + 1);
    for (const pair of pairsOf(codes)) {
      const key = JSON.stringify(pair);
      pairs.set(key, (pairs.get(key) ?? 0) + 1);
    }
  }
  const found = [];
  for (const [patient, codes] of sets) {
    let worst;
    for (const pair of pairsOf(codes)) {
      const by = (single.get(pair[0]) * single.get(pair[1])) / sets.size;
      const seen = pairs.get(JSON.stringify(pair));
      const score = Math.log2(by / seen);
      if (by >= expected && score >= least && (!worst || score > worst.score)) worst = { patient, score, pair, seen, expected: by };
    }
    if (worst) found.push(worst);
  }
  return found.sort((a, b) => b.score - a.score || a.patient.localeCompare(b.patient));
}

module.exports = { rareCombinations };
