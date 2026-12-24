const { test } = require('node:test');
const assert = require('node:assert/strict');
const { fitLogistic, predictLogistic } = require('./logistic.js');

test('with no ridge the fit matches the shares of a two by two table', () => {
  const rows = (x, yes, no) => [...Array(yes + no)].map((_, i) => ({ x: [x], y: i < yes }));
  const model = fitLogistic([...rows(0, 20, 80), ...rows(1, 60, 40)], { ridge: 0 });
  assert.ok(Math.abs(predictLogistic(model, [0]) - 0.2) < 1e-6);
  assert.ok(Math.abs(predictLogistic(model, [1]) - 0.6) < 1e-6);
  assert.ok(Math.abs(model.weights[1] - Math.log(6)) < 1e-6); // the log odds ratio
});
