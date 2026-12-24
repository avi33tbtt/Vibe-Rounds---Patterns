const { test } = require('node:test');
const assert = require('node:assert/strict');
const { auc, score } = require('./scoring.js');

const rows = (p, yes, no) => [...Array(yes + no)].map((_, i) => ({ p, y: i < yes }));

test('AUC matches a hand count, and every bin keeps 5 of each', () => {
  assert.equal(auc([{ p: 0.1, y: false }, { p: 0.4, y: true }, { p: 0.35, y: false }, { p: 0.8, y: true }]), 1);
  assert.equal(auc([...rows(0.2, 1, 3), ...rows(0.6, 3, 1)]), 0.75);
  const found = score([...rows(0.1, 2, 40), ...rows(0.5, 20, 20), ...rows(0.9, 40, 2)]);
  assert.ok(found.low < found.auc && found.auc < found.high);
  for (const b of found.calibration) {
    const yes = Math.round(b.observed * b.patients);
    assert.ok(yes >= 5 && b.patients - yes >= 5);
  }
  assert.deepEqual(found.roc.at(-1), { x: 1, y: 1 });
  assert.equal(score(rows(0.5, 3, 30)), null);
});
