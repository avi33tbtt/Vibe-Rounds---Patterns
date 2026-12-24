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
  // 999 falls in the open top bin. The single 1 is hidden, and the next smallest bin with it.
  assert.deepEqual([mg.counts[0], mg.counts.filter((n) => n === null).length], [null, 2]);
});

test('small bins and cells are kept only when asked shown (ND-57)', () => {
  const { finishScatter } = require('./scatter.js');
  const values = [...Array(30).fill(5), 1, 9];
  const units = { mg: values };
  assert.ok(finishSpread({ units }).units[0].counts.includes(null));
  const open = finishSpread({ units }, true).units[0].counts;
  assert.equal(open.reduce((a, b) => a + b, 0), 32);
  const pairs = { '["a","b"]': values.map((v) => [v, v]) };
  assert.equal(finishScatter({ pairs }, true).grids[0].grid.flat().reduce((a, b) => a + b, 0), 32);
  assert.ok(finishScatter({ pairs }).grids[0].grid.flat().includes(null));
});
