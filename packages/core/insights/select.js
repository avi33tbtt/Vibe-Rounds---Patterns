// Which patients have the ticked elements, and which are left after comorbidities are taken out
// (plan section 14). Pure, so the routes and the tests share one rule. An element is system plus code
// (ND-13). Not having a record is not the same as lacking the element (ND-17), so a patient is dropped only
// for a recorded comorbidity, never for a missing one.
const MODES = ['both', 'any'];
const keyOf = ({ system, code }) => `${system}|${code}`;

// byPatient: Map(patient -> rows with system and code). Ids come back sorted, so the order says nothing.
// "both" needs every ticked element, "any" at least one. With one element they agree. No ticks, no ids.
function matchPatients(byPatient, selected, mode) {
  if (!MODES.includes(mode)) throw new Error(`mode is both or any, not ${mode}`);
  const wanted = [...new Set(selected.map(keyOf))];
  if (!wanted.length) return [];
  const test = (has) => (mode === 'both' ? wanted.every(has) : wanted.some(has));
  return [...byPatient].filter(([, rows]) => {
    const mine = new Set(rows.map(keyOf));
    return test((key) => mine.has(key));
  }).map(([patient]) => patient).sort();
}

// The other diagnoses and findings of the matched patients. group is "diagnosis" or "finding" as the rows
// say. A ticked element is never its own comorbidity. patients counts each patient once.
function comorbiditiesOf(byPatient, ids, selected) {
  const ticked = new Set(selected.map(keyOf));
  const found = new Map();
  for (const id of ids) {
    const mine = new Map((byPatient.get(id) ?? []).filter((r) => r.group && !ticked.has(keyOf(r)))
      .map((r) => [keyOf(r), r]));
    for (const [key, { system, code, group }] of mine) {
      const item = found.get(key) ?? { system, code, group, patients: 0 };
      item.patients += 1;
      found.set(key, item);
    }
  }
  return [...found.values()].sort((a, b) => a.group.localeCompare(b.group)
    || b.patients - a.patients || keyOf(a).localeCompare(keyOf(b)));
}

// ids without anyone who has a recorded comorbidity in `excluded` (the ones the person unticked).
function remainingIds(byPatient, ids, excluded) {
  const out = new Set(excluded.map(keyOf));
  if (!out.size) return [...ids];
  return ids.filter((id) => !(byPatient.get(id) ?? []).some((r) => out.has(keyOf(r))));
}

// One series per element, unit and time kind (ND-5): units and time kinds are never merged or converted.
// A series is numeric when any of its points has a number; other points are dots on a time line.
function seriesOf(rows) {
  const found = new Map();
  for (const { patientId, system, code, timeKind, time, content } of rows) {
    const value = content?.valueQuantity?.value ?? content?.valueInteger ?? null;
    const unit = content?.valueQuantity?.unit ?? null;
    const key = JSON.stringify([system, code, unit, timeKind]);
    const series = found.get(key) ?? { system, code, unit, timeKind, numeric: false, points: [] };
    series.numeric ||= typeof value === 'number';
    series.points.push({ patientId, time, value });
    found.set(key, series);
  }
  return [...found.values()];
}

module.exports = { MODES, comorbiditiesOf, matchPatients, remainingIds, seriesOf };
