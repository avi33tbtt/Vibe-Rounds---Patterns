const { test } = require('node:test');
const assert = require('node:assert/strict');
const { startComparison, addComparison, finishComparison, finishWithin } = require('./compare.js');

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

test('links of a third element sit beside the whole group share', () => {
  const e = (code) => ({ system: 's', code });
  const patients = (name, n, codes) => Array.from({ length: n }, (_, i) => [`${name}${i}`, codes(i).map(e)]);
  // Group A: 20 patients, 10 with Z. C is in 5 of those and 5 of the rest.
  const all = [...patients('a', 20, (i) => ['A', ...(i < 10 ? ['Z'] : []), ...(i < 5 || (i >= 10 && i < 15) ? ['C'] : [])]),
    ...patients('b', 20, (i) => ['B', ...(i < 10 ? ['Z'] : [])])];
  const pair = [e('A'), e('B')];
  const overall = addComparison(startComparison(), new Map(all), pair);
  const within = addComparison(startComparison(), new Map(all.filter(([, r]) => r.some((x) => x.code === 'Z'))), pair);
  const result = finishWithin(within, overall, e('Z'));
  assert.deepEqual([result.sizes, result.elements.map((x) => x.code)], [[10, 10], ['C']]);
  assert.deepEqual([result.elements[0].groups[0].share, result.elements[0].base[0].share], [0.5, 0.5]);
});

test('small groups are shown and marked only when asked (ND-57)', () => {
  const chosen = [{ system: 's', code: 'a' }, { system: 's', code: 'b' }];
  const rows = (...codes) => codes.map((code) => ({ system: 's', code }));
  const state = addComparison(startComparison(), new Map([['p1', rows('a', 'x')], ['p2', rows('a')], ['p3', rows('b')]]), chosen);
  assert.deepEqual(finishComparison(state).elements, []);
  const open = finishComparison(state, true);
  assert.deepEqual([open.open, open.sizes, open.both], [true, [2, 1], 0]);
  const [first] = open.elements[0].groups;
  assert.deepEqual([first.patients, first.share, first.small], [1, 0.5, true]);
});
