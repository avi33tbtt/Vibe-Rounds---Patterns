const { test } = require('node:test');
const assert = require('node:assert/strict');
const { plantedBundle } = require('../fixture/planted.js');
const { sequenceReport } = require('./sequence-report.js');
const { timelines } = require('./timelines.js');

test('the planted order stands out and unordered or unlinked pairs do not', () => {
  const byPatient = Map.groupBy(plantedBundle(2000, 3).entry.map((e) => e.resource).filter((r) => r.code)
    .map((r) => ({ patient: r.subject.reference, system: 'p', code: r.code.coding[0].code, timeKind: 'onset', start: r.onsetDateTime })),
  (r) => r.patient);
  const rows = sequenceReport(timelines(byPatient, 'onset').timelines, { maxLength: 2, least: 5 });
  const forward = (a, b) => {
    const row = rows.find((r) => r.codes.join() === `p|${a},p|${b}`);
    return row.patients / (row.patients + row.reverse);
  };
  assert.ok(forward('A', 'B') > 0.8);
  for (const [a, b] of [['C', 'D'], ['E', 'F']]) assert.ok(Math.abs(forward(a, b) - 0.5) < 0.1);
});

test('shares that would give a small group away are not given', () => {
  const line = (...codes) => codes.map((code, i) => ({ day: `2020-01-0${i + 1}`, codes: [code] }));
  const people = new Map(Array.from({ length: 9 }, (_, i) => [i, i < 7 ? line('A', 'B') : line('A')]));
  const [row] = sequenceReport(people);
  assert.deepEqual([row.patients, row.share, row.baseRate, row.reverse], [7, null, null, 0]);
});
