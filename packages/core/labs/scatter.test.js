const { test } = require('node:test');
const assert = require('node:assert/strict');
const { startScatter, addScatter, maskGrid, finishScatter } = require('./scatter.js');

test('binned scatter gives counts only and no hidden cell can be worked out from its line', () => {
  assert.deepEqual(maskGrid([[2, 9], [8, 7]]), [[null, null], [null, null]]);
  const lab = (code) => ({ system: 's', code });
  const byPatient = new Map(Array.from({ length: 30 }, (_, i) => [`p${i}`,
    ['x', 'y'].map((code) => ({ ...lab(code), value: i, unit: 'mg' }))]));
  byPatient.set('one', [{ ...lab('x'), value: 1, unit: 'mg' }]);
  const { grids: [g] } = finishScatter(addScatter(startScatter(), byPatient, lab('x'), lab('y')));
  assert.equal(g.patients, 30);
  assert.equal(g.grid.flat().reduce((a, n) => a + n, 0), 30);
});
