const { test } = require('node:test');
const assert = require('node:assert/strict');
const { startCohort, addToCohort, reasonToLeave } = require('./cohort.js');

const elements = { a: { system: 's', code: '1' }, b: { system: 's', code: '2' } };
const cohort = { include: ['a'], exclude: ['b'], age: { min: 18, max: 60 }, dates: { from: '2020-01-01', to: '2020-12-31' } };
const a = { system: 's', code: '1', start: '2020-03-01' };
const patient = (id, more = {}) => ({ id, sex: 'female', age: 40, records: [a], ...more });

test('each patient is in, or left out for one stated reason (ND-17)', () => {
  const why = (more) => reasonToLeave(cohort, elements, patient('p', more));
  assert.equal(why(), null);
  assert.equal(why({ age: null }), 'ageUnknown');
  assert.equal(why({ age: 61 }), 'age');
  assert.equal(why({ records: [{ ...a, start: '2019-01-01' }] }), 'noneInDates');
  assert.equal(why({ records: [{ ...a, code: '3' }] }), 'notIncluded');
  assert.equal(why({ records: [a, { system: 's', code: '2' }] }), 'excluded'); // undated: could be inside
  assert.equal(why({ records: [a, { system: 's', code: '2', start: '2019-01-01' }] }), null);
  assert.equal(reasonToLeave({ include: [], exclude: [], sex: ['male'] }, elements, patient('p')), 'sex');
  const state = addToCohort(startCohort(), cohort, elements, [patient('x'), patient('y', { age: 90 })]);
  assert.deepEqual([state.ids, state.patients, state.left.age], [['x'], 2, 1]);
});
