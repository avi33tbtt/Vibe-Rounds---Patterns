// Frequent orders of codes by PrefixSpan (row P27.1). A sequence is codes first recorded on strictly later days;
// codes of one day have no order between them. timelines: as timelines.js gives.
const DAY = 86400000;

// Sequences of 2 to maxLength codes followed by at least `least` patients, the next step within maxGap days.
// Each: { codes, patients }. Most common first; ties by name. With a gap limit every possible end of a match is
// kept, so an early match cannot hide a later one that fits.
function prefixSpan(timelines, { least = 5, maxLength = 3, maxGap = 36500, most = 200 } = {}) {
  const people = [...timelines.values()].map((steps) => steps.map((s) => ({ at: Date.parse(s.day) / DAY, codes: s.codes })));
  const found = [];
  // ends: Map(patient index -> Set of step indexes where a match of prefix can end).
  const grow = (prefix, ends) => {
    const next = new Map(); // code -> ends
    for (const [who, set] of ends) {
      const steps = people[who];
      for (const end of set) {
        for (let i = end + 1; i < steps.length && steps[i].at - steps[end].at <= maxGap; i += 1) {
          for (const code of steps[i].codes) {
            if (!next.has(code)) next.set(code, new Map());
            const mine = next.get(code);
            if (!mine.has(who)) mine.set(who, new Set());
            mine.get(who).add(i);
          }
        }
      }
    }
    for (const [code, mine] of next) {
      if (mine.size < least) continue;
      const codes = [...prefix, code];
      found.push({ codes, patients: mine.size });
      if (codes.length < maxLength) grow(codes, mine);
    }
  };
  const first = new Map();
  people.forEach((steps, who) => steps.forEach((step, i) => {
    for (const code of step.codes) {
      if (!first.has(code)) first.set(code, new Map());
      if (!first.get(code).has(who)) first.get(code).set(who, new Set());
      first.get(code).get(who).add(i);
    }
  }));
  for (const [code, ends] of first) if (ends.size >= least) grow([code], ends);
  const name = (s) => s.codes.join('\u0000');
  return found.sort((a, b) => b.patients - a.patients || name(a).localeCompare(name(b))).slice(0, most);
}

module.exports = { prefixSpan };
