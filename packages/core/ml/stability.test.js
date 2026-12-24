const { test } = require('node:test');
const assert = require('node:assert/strict');
const { cluster } = require('./hcluster.js');
const { groupStability } = require('./stability.js');
const { random } = require('./random.js');

const people = (codesOf) => new Map(Array.from({ length: 90 }, (_, i) => [`p${String(i).padStart(2, '0')}`, codesOf(i)]));
const scores = (sets) => {
  const groupsOf = (s) => cluster(s, { groups: 3 }).groups;
  return groupStability(sets, groupsOf(sets), groupsOf);
};

test('real groups are stable and groups cut from noise are not', () => {
  assert.ok(scores(people((i) => [['a', 'b'], ['c', 'd'], ['e', 'f']][i % 3])).every((g) => g.stable));
  const next = random(4);
  const noise = people(() => [...'abcdefghij'].filter(() => next() < 0.4));
  assert.ok(scores(noise).some((g) => !g.stable));
});
