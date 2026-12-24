// Patients as sets of codes or as timelines of codes, for the methods of plan sections 27 to 29 (row P26.2).
// A timeline uses one kind of time only (ND-5). What cannot be used is counted, never guessed (ND-17).
const keyOf = ({ system, code }) => `${system}|${code}`;

// byPatient: Map(patient -> rows of { system, code, timeKind, start }), start a written time or null.
// Map(patient -> sorted codes). Time plays no part.
const codeSets = (byPatient) => new Map([...byPatient].map(([patient, rows]) => [patient, [...new Set(rows.map(keyOf))].sort()]));

// timelines: Map(patient -> [{ day, codes }]) by day, the same day being one step, each code at its first day.
// leftOut: patients with no dated record of this kind, and codes of the others that have none.
function timelines(byPatient, timeKind) {
  const found = new Map();
  const leftOut = { patients: 0, codes: 0 };
  for (const [patient, rows] of byPatient) {
    const first = new Map(); // code -> earliest day of this kind
    for (const row of rows) {
      // A month or a year cannot be put in order with days.
      if (row.timeKind !== timeKind || !(row.start?.length >= 10)) continue;
      const day = row.start.slice(0, 10);
      const code = keyOf(row);
      if (!first.has(code) || day < first.get(code)) first.set(code, day);
    }
    if (!first.size) {
      leftOut.patients += 1;
      continue;
    }
    leftOut.codes += new Set(rows.map(keyOf)).size - first.size;
    const days = Map.groupBy(first, ([, day]) => day);
    found.set(patient, [...days].sort(([a], [b]) => a.localeCompare(b))
      .map(([day, codes]) => ({ day, codes: codes.map(([code]) => code).sort() })));
  }
  return { timelines: found, leftOut };
}

module.exports = { codeSets, timelines, keyOf };
