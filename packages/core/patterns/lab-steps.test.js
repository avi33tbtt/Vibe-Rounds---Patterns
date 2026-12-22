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
