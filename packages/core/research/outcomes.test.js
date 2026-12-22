const { test } = require('node:test');
const assert = require('node:assert/strict');
const { outcomeOf, startOutcomes, addOutcome, outcomesOf } = require('./outcomes.js');
const { splitOf } = require('../../../apps/api/src/population-overview.js');

const index = { system: 's', code: 'i' };
const outcome = { system: 's', code: 'o' };
const at = (code, start) => ({ system: 's', code, start });
const of = (...records) => outcomeOf(records, { index, outcome }, 90);

test('outcome states stay apart, and no record is never "no outcome" (ND-17)', () => {
  const i = at('i', '2020-01-01');
  assert.equal(of(i, at('o', '2020-02-01')), 'recorded');
  assert.equal(of(i, at('o', '2020-01-01')), 'sameDay');
  assert.equal(of(i, at('o', '2019-01-01'), at('o', '2021-01-01')), 'before');
  assert.equal(of(i, at('x', '2020-06-01')), 'none');
  assert.equal(of(i, at('x', '2020-02-01')), 'short');
  assert.equal(of(i, at('o', undefined), at('x', '2021-01-01')), 'unknown');
  assert.equal(of(at('i', '2020'), at('o', '2021-01-01')), 'unknown'); // no index day
});

test('outcome counts: a breakdown with a cell of 1 to 4 is left out whole (ND-2)', () => {
  const tally = startOutcomes();
  const add = (n, state, sex) => { for (let k = 0; k < n; k += 1) addOutcome(tally, state, { sex, ageBand: '40 to 64' }); };
  add(10, 'recorded', 'female');
  add(7, 'none', 'female');
  add(8, 'recorded', 'male');
  add(3, 'none', 'male');
  const made = outcomesOf(tally, splitOf);
  assert.equal(made.bySex, null);
  assert.equal(made.byAge[0].recorded, 18);
  assert.equal(made.states.find((s) => s.name === 'none').patients, 10);
  assert.deepEqual(outcomesOf(addOutcome(startOutcomes(), 'none', { sex: 'male', ageBand: 'unknown' }), splitOf), { patients: '<5' });
});
