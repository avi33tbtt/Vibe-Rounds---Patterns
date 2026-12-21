const { test } = require('node:test');
const assert = require('node:assert/strict');
const { startComparison, addComparison, finishComparison } = require('./compare.js');

test('comparison leaves out patients with both, gives shares with intervals and hides small parts', () => {
  const e = (code) => ({ system: 's', code });
  const patients = (name, n, codes) => Array.from({ length: n }, (_, i) => [`${name}${i}`, codes(i).map(e)]);
  const groups = new Map([
    ...patients('a', 10, (i) => ['A', ...(i < 6 ? ['C'] : []), ...(i < 2 ? ['D'] : [])]),
    ...patients('b', 10, (i) => ['B', ...(i < 5 ? ['C'] : [])]),
    ...patients('x', 5, () => ['A', 'B', 'C']),
  ]);
  const result = finishComparison(addComparison(startComparison(), groups, [e('A'), e('B')]));
  assert.deepEqual([result.sizes, result.both, result.compared], [[10, 10], 5, 2]);
  const [c, d] = result.elements;
  // 6 of 10 leaves 4 without, so it is hidden; 5 of 10 is shown.
  assert.deepEqual(c.groups.map((g) => [g.patients, g.share]), [['Hidden', null], [5, 0.5]]);
  assert.ok(c.groups[1].interval.low < 0.5 && c.groups[1].interval.high > 0.5);
  assert.deepEqual(d.groups.map((g) => g.patients), ['<5', 0]);

  const few = finishComparison(addComparison(startComparison(), new Map(patients('a', 3, () => ['A'])), [e('A'), e('B')]));
  assert.deepEqual([few.sizes, few.elements], [['<5', '<5'], []]);
});
