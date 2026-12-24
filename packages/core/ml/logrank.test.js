const { test } = require('node:test');
const assert = require('node:assert/strict');
const { logrank, compareCurves } = require('./logrank.js');

// Freireich 6-MP leukaemia trial, a standard published example. A negative time is censored.
const times = (list) => list.map((t) => [Math.abs(t), t > 0 ? 1 : 0]);
const treated = times([6, 6, 6, -6, 7, -9, 10, -10, -11, 13, 16, -17, -19, -20, 22, 23, -25, -32, -32, -34, -35]);
const control = times([1, 1, 2, 2, 3, 4, 4, 5, 5, 8, 8, 8, 8, 11, 11, 12, 12, 15, 17, 22, 23]);

test('log-rank matches the reference values', () => {
  const { chiSquare, p } = logrank(treated, control);
  assert.ok(Math.abs(chiSquare - 16.79) < 0.01);
  assert.ok(Math.abs(p - 4.17e-5) < 1e-6);
});

test('small groups get neither a curve nor a test', () => {
  const found = compareCurves(treated.slice(0, 19), control);
  assert.deepEqual([found.groups[0], found.test], [{ patients: null, points: [] }, null]);
  assert.equal(compareCurves(treated, control).groups[1].patients, 21);
});
