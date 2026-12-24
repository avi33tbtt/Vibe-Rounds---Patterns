const { test } = require('node:test');
const assert = require('node:assert/strict');
const { random } = require('./random.js');
const { predictionReport } = require('./prediction-report.js');

const next = random(3);
const timelines = new Map([...Array(600)].map((_, i) => {
  const a = next() < 0.5;
  const later = next() < (a ? 0.6 : 0.1);
  return [`p${String(i).padStart(3, '0')}`, [
    { day: '2020-01-01', codes: a ? ['a', 'b'] : ['b', 'c'] },
    { day: '2021-01-01', codes: later ? ['target'] : ['d'] },
  ]];
}));

test('a planted signal is found on held-out patients, and no patient is in the report', () => {
  const report = predictionReport(timelines, { target: 'target', index: '2020-06-01' });
  assert.ok(report.logistic.low > 0.6);
  assert.ok(report.baseRate > 0.2 && report.baseRate < 0.5);
  assert.ok(!JSON.stringify(report).includes('p001'));
  assert.ok(predictionReport(timelines, { target: 'target', index: '2030-01-01' }).refused);
});
