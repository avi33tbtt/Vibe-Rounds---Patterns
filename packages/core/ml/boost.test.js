const { test } = require('node:test');
const assert = require('node:assert/strict');
const { fitBoost, predictBoost } = require('./boost.js');

test('two records that matter only together are learnt', () => {
  // The outcome is likely when exactly one of the two is recorded, which no single weight can say.
  const rows = [[0, 0], [0, 1], [1, 0], [1, 1]].flatMap((x, at) => [...Array(at === 3 ? 90 : 100)]
    .map((_, i) => ({ x, y: i % 10 < (x[0] !== x[1] ? 8 : 2) })));
  const model = fitBoost(rows);
  assert.ok(predictBoost(model, [0, 1]) > 0.7);
  assert.ok(predictBoost(model, [1, 1]) < 0.3);
});
