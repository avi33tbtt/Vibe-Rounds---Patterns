const { test } = require('node:test');
const assert = require('node:assert/strict');
const { startJourneys, addJourneys, finishJourneys } = require('./medications.js');

test('first and next new medication keep kinds and unknown order apart and hide small groups', () => {
  const byPatient = new Map();
  const add = (name, n, ...rows) => {
    for (let i = 0; i < n; i++) {
      byPatient.set(`${name}${i}`, rows.map(([code, start, timeKind = 'effective']) => ({ system: 's', code, start, timeKind })));
    }
  };
  add('switch', 7, ['A', '2020-01-01'], ['B', '2020-02-15', 'recorded']);
  add('only', 6, ['A', '2020-01-01']);
  add('year', 2, ['A', '2020'], ['B', '2020-02-01']);
  add('rare', 1, ['C', '2020-01-01']);
  const result = finishJourneys(addJourneys(startJourneys(), byPatient));
  const a = [{ system: 's', code: 'A', kind: 'effective' }];
  // 1 rare and 2 unknown make only 3 hidden, so the smallest shown row (6) is hidden with them.
  assert.deepEqual(result, { any: 16, unordered: null, hidden: 3, paths: [{ first: a,
    next: [{ system: 's', code: 'B', kind: 'recorded' }], patients: 7, gaps: { under30: 0, under365: 7, more: 0 } }] });
  assert.equal(finishJourneys(startJourneys()).any, '<5');
});

test('small rows and bands are kept only when asked shown (ND-57)', () => {
  const counts = addJourneys(startJourneys(), new Map([['p', [{ system: 's', code: 'a', timeKind: 'effective', start: '2020-01-01' }]]]));
  assert.equal(finishJourneys(counts).any, '<5');
  const open = finishJourneys(counts, true);
  assert.deepEqual([open.any, open.paths[0].patients, open.hidden], [1, 1, 0]);
});
