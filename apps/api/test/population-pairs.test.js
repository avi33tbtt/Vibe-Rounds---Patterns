const { test } = require('node:test');
const assert = require('node:assert/strict');
const { populationPairsJob } = require('../src/population-pairs.js');

test('population pairs: 5 patients are shown, fewer are masked (ND-2)', () => {
  const pair = (followedBy, startedBefore) => ({ followedBy, startedBefore });
  const state = { pairs: new Map([['b', pair(4, 0)], ['a', pair(5, 6)]]) };
  assert.deepEqual(populationPairsJob.result(state, { batch: 1 }).pairs, [pair(5, 6), pair('<5', '<5')]);
  assert.equal(populationPairsJob.total({ patients: 101 }), 3);
});
