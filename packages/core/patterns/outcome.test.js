const { test } = require('node:test');
const assert = require('node:assert/strict');
const { outcomeOf, EXCLUDED } = require('./outcome.js');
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

test('an absent element recorded in its gap is its own state; an undated one is "unknown" (ND-49, ND-17)', () => {
  const rule = { windowDays: 30, minFollowUpDays: 30 };
  const of = (times, { after = 0, b = ['2020-01-20'], rest = [], lastSeen = '2021-01-01', within } = {}) => outcomeOf(
    { a: ['2020-01-01'], b, rest, lastSeen, absent: [{ after, times, within }] }, rule);
  // Between A and B: after A, up to and on the day of B.
  assert.equal(of(['2020-01-10']), EXCLUDED);
  assert.equal(of(['2020-01-20']), EXCLUDED);
  for (const time of ['2019-12-01', '2020-01-01', '2020-01-21']) assert.equal(of([time]), 'B after A');
  assert.equal(of([null]), 'unknown');
  assert.equal(of(['2020']), 'unknown');
  assert.equal(of([null, '2020-01-10']), EXCLUDED); // one dated record is enough
  // B not reached: the window of B is looked through, and short follow-up does not hide a record.
  assert.equal(of(['2020-01-31'], { b: [] }), EXCLUDED);
  assert.equal(of(['2020-02-01'], { b: [] }), 'no B recorded');
  assert.equal(of(['2020-01-05'], { b: [], lastSeen: '2020-01-10' }), EXCLUDED);
  assert.equal(of(['2020-01-05'], { b: ['2019-12-01'] }), 'B before A'); // order already broke the chain
  // After the last step, within its window, and "none" needs enough follow-up.
  assert.equal(of(['2020-02-19'], { after: 1 }), EXCLUDED);
  assert.equal(of(['2020-02-20'], { after: 1 }), 'B after A');
  assert.equal(of(['2020-02-20'], { after: 1, within: 60 }), EXCLUDED);
  assert.equal(of([], { after: 1, lastSeen: '2020-01-25' }), 'insufficient follow-up');
  // A later gap of a chain, and a gap never reached.
  const rest = [['2020-02-10']];
  assert.equal(of(['2020-02-01'], { after: 1, rest }), EXCLUDED);
  assert.equal(of(['2020-02-01'], { after: 2, rest, b: [] }), 'no B recorded');
});
