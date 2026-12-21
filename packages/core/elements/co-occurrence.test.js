const { test } = require('node:test');
const assert = require('node:assert/strict');
const { startCounts, addPatients, finishCounts } = require('./co-occurrence.js');

test('co-occurrence counts patients once, gives share and base rate, and hides small cells', () => {
  const element = (code) => ({ system: 's', code });
  // 20 patients: A in the first 10; B in 8 of those and 2 others; C in 2; D only without A.
  const patients = Array.from({ length: 20 }, (_, i) => [`p${i}`, [
    ...(i < 10 ? [element('A'), element('A')] : []),
    ...(i < 8 || i >= 18 ? [element('B')] : []),
    ...(i < 2 ? [element('C')] : []),
    ...(i >= 12 ? [element('D')] : []),
  ]]);
  const counts = startCounts();
  for (const slice of [patients.slice(0, 7), patients.slice(7)]) addPatients(counts, new Map(slice), element('A'));
  assert.deepEqual(finishCounts(counts, 20), {
    total: 20,
    selected: 10,
    compared: 3,
    elements: [
      { system: 's', code: 'B', patients: 10, both: 8, share: 0.8, baseRate: 0.5 },
      { system: 's', code: 'C', patients: '<5', both: '<5', share: null, baseRate: null },
    ],
  });

  const few = finishCounts(addPatients(startCounts(), new Map(patients.slice(0, 3)), element('A')), 20);
  assert.equal(few.selected, '<5');
  assert.ok(few.elements.every((e) => e.both === '<5' && e.share === null));
});
