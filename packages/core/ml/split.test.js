const { test } = require('node:test');
const assert = require('node:assert/strict');
const { byPatient, atIndex } = require('./split.js');

test('a patient split is repeatable, whole and ignores input order', () => {
  const ids = Array.from({ length: 10 }, (_, i) => `p${i}`);
  const split = byPatient(ids, 0.3, 5);
  assert.deepEqual(split, byPatient(ids.toReversed(), 0.3, 5));
  assert.equal(split.test.length, 3);
  assert.deepEqual([...split.test, ...split.train].sort(), ids);
});

test('nothing on or after the index day, and never the target, becomes a feature', () => {
  const step = (day, ...codes) => ({ day, codes });
  const { rows, leftOut } = atIndex(new Map([
    ['later', [step('2020-01-01', 'A'), step('2021-01-01', 'B', 'T')]],
    ['never', [step('2020-01-01', 'A')]],
    ['already', [step('2020-01-01', 'T')]],
    ['new', [step('2021-01-01', 'A', 'T')]],
  ]), '2021-01-01', 'T');
  assert.deepEqual(rows, [
    { patient: 'later', features: ['A'], outcome: true, lastDay: '2021-01-01' },
    { patient: 'never', features: ['A'], outcome: false, lastDay: '2020-01-01' },
  ]);
  assert.deepEqual(leftOut, { already: 1, noHistory: 1 });
});
