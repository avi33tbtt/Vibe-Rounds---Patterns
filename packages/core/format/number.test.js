const { test } = require('node:test');
const assert = require('node:assert/strict');
const { formatNumber } = require('./number.js');

test('display rounding only: fixture change, whole, small and bad values', () => {
  const change = 101.91 - 61.7;
  assert.equal(formatNumber(change), '40.21');
  assert.notEqual(change, 40.21); // the value itself is untouched
  assert.equal(formatNumber(90), '90');
  assert.equal(formatNumber(8.420000000000002), '8.42');
  assert.equal(formatNumber(0.00123), '0.0012');
  assert.equal(formatNumber(-0), '0');
  assert.throws(() => formatNumber(NaN), /Not a number/);
});
