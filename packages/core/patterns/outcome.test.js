const { test } = require('node:test');
const assert = require('node:assert/strict');
const { outcomeOf } = require('./outcome.js');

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
