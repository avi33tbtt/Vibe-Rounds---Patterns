const { test } = require('node:test');
const assert = require('node:assert/strict');
const { addLabs, labsOf } = require('./lab-summary.js');
const { splitOf } = require('../../../apps/api/src/population-overview.js');

test('lab summary: units apart, shares of those with a range, trends, small counts hidden (ND-2, ND-6)', () => {
  const state = {};
  const results = (values, unit = 'u', code) => values.map((value, i) => ({
    system: 's', code: 'x', unit, value, time: `2020-0${i + 1}-01`, timeKind: 'effective',
    flag: code ? { interpretation: [{ coding: [{ code }] }] } : {},
  }));
  for (let i = 0; i < 10; i += 1) addLabs(state, results([1, 2, 3], 'u', 'H'));
  for (let i = 0; i < 10; i += 1) addLabs(state, results([3], 'u', 'N'));
  for (let i = 0; i < 6; i += 1) addLabs(state, results([5], 'v'));
  addLabs(state, results([5], 'w'));
  const [first, second, ...more] = labsOf(state, splitOf);
  assert.deepEqual([first.unit, first.patients, first.range.judged, first.range.above, first.range.below],
    ['u', 20, 20, { patients: 10, share: 0.5 }, { patients: 0, share: 0 }]);
  assert.deepEqual(first.trends, [{ name: 'rising', patients: 10 }, { name: 'too few dated results', patients: 10 }]);
  assert.deepEqual([second.unit, second.patients, second.range, more.length], ['v', 6, null, 0]);
});
