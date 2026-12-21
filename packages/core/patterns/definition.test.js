const { test } = require('node:test');
const assert = require('node:assert/strict');
const { definePattern } = require('./definition.js');

test('the same meaning has one hash; any change has another (ND-11)', () => {
  const a = { system: 's', code: '1' };
  const b = { system: 's', code: '2' };
  const first = definePattern({ a, b });
  assert.equal(definePattern({ windowDays: 90, b: { code: '2', system: 's' }, a }).hash, first.hash);
  assert.notEqual(definePattern({ a, b, windowDays: 30 }).hash, first.hash);
  assert.notEqual(definePattern({ a: b, b: a }).hash, first.hash);
  assert.throws(() => definePattern({ a, b: a }));
  assert.throws(() => definePattern({ a, b, windowDays: 0 }));
});
