const { test } = require('node:test');
const assert = require('node:assert/strict');
const { stepTimes } = require('./lab-steps.js');
const { definePattern } = require('./definition.js');
const { outcomeOf } = require('./outcome.js');

const flag = (code) => ({ interpretation: [{ coding: [{ code }] }] });
const range = { referenceRange: [{ low: { value: 4, unit: '%' }, high: { value: 6, unit: '%' } }] };
const result = (time, value, how = range, unit = '%') => ({ time, timeKind: 'effective', value, unit, flag: how });
const a = { system: 's', code: 'a' };
const lab = { system: 's', code: 'n' };

test('above and below come from the flag or stored range only', () => {
  const results = [
    result('2020-01-01', 7), result('2020-02-01', 3), result('2020-03-01', 5), result('2020-04-01', 9, {}),
    result('2020-05-01', 1, flag('H')), result(null, 8), result('2020-06-01', 50, range, 'other'),
  ];
  assert.deepEqual(stepTimes(results, 'above'), ['2020-01-01', '2020-05-01', null]);
  assert.deepEqual(stepTimes(results, 'below'), ['2020-02-01']);
  assert.throws(() => stepTimes(results, 'odd'));
});

test('a lab step is part of the pattern and its fingerprint, and the outcome reads its times', () => {
  const made = definePattern({ steps: [a, { ...lab, is: 'above' }] });
  assert.deepEqual(made.definition.b, { code: 'n', is: 'above', system: 's' });
  assert.notEqual(made.hash, definePattern({ steps: [a, lab] }).hash);
  assert.notEqual(made.hash, definePattern({ steps: [a, { ...lab, is: 'below' }] }).hash);
  // The same lab twice running is allowed only with different conditions.
  definePattern({ steps: [{ ...lab, is: 'below' }, { ...lab, is: 'above' }] });
  assert.throws(() => definePattern({ steps: [{ ...lab, is: 'above' }, { ...lab, is: 'above' }] }));
  assert.throws(() => definePattern({ steps: [a, { ...lab, is: 'odd' }] }));
  assert.throws(() => definePattern({ steps: [a, { absent: { ...lab, is: 'above' } }, lab] }));

  const b = stepTimes([result('2020-01-15', 5), result('2020-02-01', 7)], 'above');
  assert.equal(outcomeOf({ a: ['2020-01-01'], b, lastSeen: '2020-12-01' }, made.definition), 'B after A');
});

test('rising and falling are taken at the third of three dated results, unit and date kind apart (row P14.2)', () => {
  const at = (month, value, extra) => ({ ...result(`2020-0${month}-01`, value, {}), ...extra });
  const series = [at(1, 5), at(2, 6), at(3, 7), at(4, 8), at(5, 6), at(6, 4)];
  assert.deepEqual(stepTimes(series, 'rising'), ['2020-03-01', '2020-04-01']);
  assert.deepEqual(stepTimes(series, 'falling'), ['2020-06-01']);
  // Another unit or kind of date never fills a gap, and a change within 10% of the median is level.
  assert.deepEqual(stepTimes([at(1, 5), at(2, 6), at(3, 7, { unit: 'mg' })], 'rising'), []);
  assert.deepEqual(stepTimes([at(1, 5), at(2, 6), at(3, 7, { timeKind: 'recorded' })], 'rising'), []);
  assert.deepEqual(stepTimes([at(1, 100), at(2, 101), at(3, 102)], 'rising'), []);
  assert.deepEqual(stepTimes([at(1, 5), at(2, 6), at(3, 7, { time: null })], 'rising'), [null]);

  const { definition } = definePattern({ steps: [a, { ...lab, is: 'rising' }] });
  const rule = { ...definition };
  assert.equal(outcomeOf({ a: ['2020-02-15'], b: stepTimes(series, 'rising'), lastSeen: '2020-12-01' }, rule), 'B after A');
  assert.equal(outcomeOf({ a: ['2020-01-01'], b: [null], lastSeen: '2020-12-01' }, rule), 'unknown');
});
