const { test } = require('node:test');
const assert = require('node:assert/strict');
const { outcomeOf } = require('./outcome.js');
const { definePattern } = require('./definition.js');

test('outcome states are kept apart (ND-17, ND-30)', () => {
  const rule = { windowDays: 90, minFollowUpDays: 90 };
  const of = (b, lastSeen = '2021-01-01', a = ['2020-01-01']) => outcomeOf({ a, b, lastSeen }, rule);
  assert.equal(of(['2020-03-31']), 'B after A'); // day 90
  assert.equal(of(['2020-04-01']), 'no B recorded'); // day 91
  assert.equal(of(['2019-12-31', '2020-02-01']), 'B before A');
  assert.equal(of(['2020-01-01']), 'same time');
  assert.equal(of([], '2020-03-01'), 'insufficient follow-up');
  assert.equal(of(['2020']), 'unknown');
  assert.equal(of(['2020-02-01'], '2020-02-01'), 'B after A'); // short follow-up does not hide a B
  assert.equal(of([], '2021-01-01', []), null);
});

test('a chain needs every step in turn, each within the window of the one before', () => {
  const rule = { windowDays: 30, minFollowUpDays: 30 };
  const chain = (rest, lastSeen = '2021-01-01') => outcomeOf(
    { a: ['2020-01-01'], b: ['2020-01-20'], rest, lastSeen }, rule);
  assert.equal(chain([['2020-02-10'], ['2020-03-01']]), 'B after A');
  assert.equal(chain([['2020-02-10'], ['2020-06-01']]), 'no B recorded');
  assert.equal(chain([['2020-01-05']]), 'no B recorded');
  assert.equal(chain([['2020-06-01']], '2020-01-25'), 'insufficient follow-up');
  assert.equal(chain([['']]), 'unknown');
});

test('each step can have its own window; equal windows keep the old fingerprint', () => {
  const steps = ['1', '2', '3'].map((code) => ({ system: 's', code }));
  const { definition, hash } = definePattern({ steps, stepWindows: [10, 60] });
  assert.deepEqual([definition.stepWindows, definition.windowDays], [[10, 60], 60]);
  const of = (second, third) => outcomeOf({ a: ['2020-01-01'], b: [second], rest: [[third]], lastSeen: '2021-01-01' }, definition);
  assert.equal(of('2020-01-11', '2020-03-11'), 'B after A'); // day 10, then day 60 after that
  assert.equal(of('2020-01-12', '2020-02-01'), 'no B recorded'); // step 2 on day 11
  assert.equal(of('2020-01-11', '2020-03-12'), 'no B recorded'); // step 3 on day 61
  assert.notEqual(definePattern({ steps, stepWindows: [60, 10] }).hash, hash);
  assert.equal(definePattern({ steps, stepWindows: [30, 30] }).hash, definePattern({ steps, windowDays: 30 }).hash);
  for (const stepWindows of [[10], [10, 0], [10, 20, 30], '10,20', null]) {
    assert.throws(() => definePattern({ steps, stepWindows }), /Step windows/);
  }
});
