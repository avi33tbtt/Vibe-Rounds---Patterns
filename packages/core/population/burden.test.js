const { test } = require('node:test');
const assert = require('node:assert/strict');
const { startBurden, addBurden, burdenOf } = require('./burden.js');
const { splitOf } = require('../../../apps/api/src/population-overview.js');

test('burden: sizes add up, combinations are whole sets, and no rest under 5 can be worked out (ND-2)', () => {
  const state = startBurden();
  const add = (n, keys) => { for (let i = 0; i < n; i += 1) addBurden(state, keys); };
  add(10, []);
  add(8, ['a', 'a']);
  add(20, ['b', 'a']);
  add(6, ['a', 'c']);
  add(2, ['b', 'c']); // listing 20 and 6 of the 28 would give these 2 away
  add(5, ['a', 'b', 'c']);
  const { perPatient, combinations } = burdenOf(state, splitOf);
  assert.deepEqual(perPatient.map((s) => [s.name, s.patients]), [['0', 10], ['1', 8], ['2', 28], ['3', 5]]);
  assert.deepEqual(combinations.map((c) => [c.keys.join(''), c.patients]), [['ab', 20], ['abc', 5]]);
});

// Row P17.14: this looped for ever.
test('a size that only 1 to 4 patients have, with nothing listed of it, ends and keeps other sizes', () => {
  const state = startBurden();
  for (let i = 0; i < 6; i += 1) addBurden(state, ['a', 'b', 'c']);
  for (let i = 0; i < 3; i += 1) addBurden(state, ['a', 'b']);
  assert.deepEqual(burdenOf(state, (t) => t).combinations, [{ keys: ['a', 'b', 'c'], patients: 6 }]);
});
