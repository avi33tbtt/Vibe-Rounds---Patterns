const { test } = require('node:test');
const assert = require('node:assert/strict');
const { cox } = require('./cox.js');

// Freireich 6-MP leukaemia data; a negative time is censored. Reference (Breslow ties): 1.5092, se 0.4096.
const rows = (list, x) => list.map((t) => ({ days: Math.abs(t), event: t > 0 ? 1 : 0, x: [x] }));
const data = [
  ...rows([6, 6, 6, -6, 7, -9, 10, -10, -11, 13, 16, -17, -19, -20, 22, 23, -25, -32, -32, -34, -35], 0),
  ...rows([1, 1, 2, 2, 3, 4, 4, 5, 5, 8, 8, 8, 8, 11, 11, 12, 12, 15, 17, 22, 23], 1),
];

test('Cox fit matches the reference values', () => {
  const { coefficients, errors, events } = cox(data);
  assert.ok(Math.abs(coefficients[0] - 1.5092) < 0.001);
  assert.ok(Math.abs(errors[0] - 0.4096) < 0.001);
  assert.equal(events, 30);
});

test('a column that says nothing, or no outcome, gives no fit', () => {
  assert.equal(cox(data.map((r) => ({ ...r, x: [1] }))), null);
  assert.equal(cox(data.map((r) => ({ ...r, event: 0 }))), null);
});
