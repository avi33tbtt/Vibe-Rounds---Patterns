const { test } = require('node:test');
const assert = require('node:assert/strict');
const { cox } = require('./cox.js');
const { checkProportional } = require('./cox-check.js');
const { random } = require('./random.js');

// Constant ratio of 2, or a ratio that flips: group 1 fails early under a shape of 0.4 against 2.5.
function sample(flip) {
  const next = random(11);
  return Array.from({ length: 600 }, (_, i) => {
    const x = i % 2;
    const e = -Math.log(1 - next());
    const days = flip ? e ** (1 / (x ? 0.4 : 2.5)) : e / (x ? 2 : 1);
    return { days, event: 1, x: [x] };
  });
}

test('a steady ratio passes and a changing one is caught', () => {
  const p = (rows) => checkProportional(rows, cox(rows).coefficients)[0].p;
  assert.ok(p(sample(false)) > 0.05);
  assert.ok(p(sample(true)) < 0.001);
});
