// Care gap, care record and rare checks for one patient (plan section 26, ND-63). A missing record is not a
// missed action (ND-17). Pure.
// points: [{ system, code, name, kind, class, start, end, flag }]. held: Map(element or pair -> patients).
const { item } = require('./checks-lab.js');

// DEMO RULES, NOT APPROVED (ND-6). "Few" is under this many patients of the batch; no exact count is given (ND-2).
const FEW = 5;
const DIAGNOSIS = ['clinical condition', 'pregnancy'];
const NORMAL = ['n', 'within range', 'normal'];

const keyOf = (x) => `${x.system}|${x.code}`;
const pairOf = (a, b) => [a, b].sort().join(' & ');
const dayOf = (p) => (p.start?.length >= 10 ? p.start.slice(0, 10) : null);
const flagged = (p) => !!p.flag && !NORMAL.includes(String(p.flag).toLowerCase());

function careChecks(points, held = new Map()) {
  const found = [];
  const add = (group, rule, rows, explain) => found.push(item(group, rule, rows[0], rows, explain));
  const elements = [...Map.groupBy(points, keyOf).values()];
  const diagnoses = elements.filter((r) => DIAGNOSIS.includes(r[0].class));
  const medicines = elements.filter((r) => r[0].kind === 'treatment');

  for (const rows of elements.filter((r) => r[0].kind === 'investigation')) {
    const dated = rows.filter(dayOf).toSorted((a, b) => dayOf(a).localeCompare(dayOf(b)));
    const last = dated.at(-1);
    if (last && flagged(last)) add('Care gap', 'A flagged result with no later repeat in the data', [last], 'Repeated elsewhere, or not yet due');
  }
  const care = points.filter((p) => ['treatment', 'procedure', 'investigation'].includes(p.kind) && dayOf(p));
  for (const rows of diagnoses) {
    const from = rows.map(dayOf).filter(Boolean).sort()[0];
    if (from && !care.some((p) => dayOf(p) >= from)) {
      add('Care gap', 'A diagnosis with no treatment or monitoring recorded', rows, 'Care elsewhere, or none needed');
    }
  }
  const firstDiagnosis = diagnoses.flat().map(dayOf).filter(Boolean).sort()[0] ?? null;
  for (const rows of medicines) {
    const dated = rows.filter(dayOf).toSorted((a, b) => dayOf(a).localeCompare(dayOf(b)));
    // Overlap needs an end date; a record with none is not taken to run on.
    const overlap = dated.flatMap((a, i) => dated.slice(i + 1).filter((b) => a.end && dayOf(b) < a.end.slice(0, 10)).map((b) => [a, b]))[0];
    if (overlap) add('Care record', 'The same medicine in overlapping records', overlap, 'A repeat prescription or a dose change');
    if (dated.length && (!firstDiagnosis || dayOf(dated[0]) < firstDiagnosis)) {
      add('Care record', 'A treatment with no diagnosis recorded before it', [dated[0]], 'Diagnosed elsewhere, or prevention');
    }
  }
  const rare = (key) => held.get(key) > 0 && held.get(key) < FEW;
  for (const rows of elements) {
    if (rare(keyOf(rows[0]))) add('Rare', 'An element held by fewer than 5 patients of the batch', [rows[0]], 'A small batch, or a coding choice');
  }
  const paired = [...diagnoses, ...medicines];
  paired.forEach((a, i) => paired.slice(i + 1).forEach((b) => {
    const [x, y] = [keyOf(a[0]), keyOf(b[0])];
    if (!rare(x) && !rare(y) && rare(pairOf(x, y))) {
      add('Rare', 'A pair held by fewer than 5 patients of the batch', [a[0], b[0]], 'A small batch, or an unusual combination');
      found.at(-1).meaning = `${a[0].name ?? a[0].code} and ${b[0].name ?? b[0].code}`;
    }
  }));
  return found;
}

module.exports = { careChecks, pairOf };
