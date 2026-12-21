const { test } = require('node:test');
const assert = require('node:assert/strict');
const { startSpread, addSpread, finishSpread } = require('./spread.js');

test('lab histogram has open ends, hides small bins and needs 20 patients', () => {
  const values = [1, ...Array(12).fill(10), ...Array(12).fill(20), 999];
  const byPatient = new Map(values.map((value, i) => [`p${i}`, [{ value, unit: 'mg' }]]));
  byPatient.set('other', [{ value: 3, unit: 'g' }]);
  const { units: [mg], hidden } = finishSpread(addSpread(startSpread(), byPatient));
  assert.equal(hidden, 1);
  assert.deepEqual([mg.patients, mg.edges[0], mg.edges.at(-1)], [26, 10, 20]);
  // The single values 1 and 999 add up to 2, so the next smallest bin is hidden with them.
  assert.equal(mg.counts.filter((n) => n === null).length, 3);
});
