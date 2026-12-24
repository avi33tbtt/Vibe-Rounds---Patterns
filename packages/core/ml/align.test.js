const { test } = require('node:test');
const assert = require('node:assert/strict');
const { align } = require('./align.js');

const steps = (...list) => list.map((codes, i) => ({ day: `2020-0${i + 1}-01`, codes: [...codes] }));

test('the same path is 0 apart, a different one 1, and an extra step is left unpaired', () => {
  assert.equal(align(steps('a', 'b'), steps('a', 'b')).distance, 0);
  assert.equal(align(steps('a', 'b'), steps('c', 'd')).distance, 1);
  const found = align(steps('a', 'x', 'b'), steps('a', 'b'));
  assert.deepEqual(found.rows.map((r) => [r.a?.codes.join(), r.b?.codes.join() ?? null]), [['a', 'a'], ['x', null], ['b', 'b']]);
  assert.equal(found.distance, 0.2);
  assert.equal(align([], []).distance, null);
});
