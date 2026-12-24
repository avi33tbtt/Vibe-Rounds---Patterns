const { test } = require('node:test');
const assert = require('node:assert/strict');
const { isolationScores } = require('./isolation.js');

test('the patient unlike the rest scores highest, the same way each time', () => {
  const sets = new Map([...Array(100)].map((_, i) => [`p${String(i).padStart(3, '0')}`, i % 2 ? ['a', 'b'] : ['a', 'c']]));
  sets.set('odd', ['x', 'y', 'z']);
  const scores = isolationScores(sets);
  assert.equal([...scores].sort((a, b) => b[1] - a[1])[0][0], 'odd');
  assert.ok(scores.get('odd') > 0.6 && scores.get('p001') < 0.6);
  assert.deepEqual(isolationScores(sets), scores);
});
