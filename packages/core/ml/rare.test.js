const { test } = require('node:test');
const assert = require('node:assert/strict');
const { rareCombinations } = require('./rare.js');

test('a pair that almost never goes together is found, and ordinary ones are not', () => {
  const sets = new Map([...Array(100)].map((_, i) => [`p${String(i).padStart(3, '0')}`, i % 2 ? ['a', 'b'] : ['c', 'd']]));
  sets.set('odd', ['a', 'c']);
  const found = rareCombinations(sets);
  assert.deepEqual(found.map((f) => [f.patient, f.pair, f.seen]), [['odd', ['a', 'c'], 1]]);
  assert.deepEqual(rareCombinations(new Map([['x', ['y', 'z']]])), []); // too few to expect anything
});
