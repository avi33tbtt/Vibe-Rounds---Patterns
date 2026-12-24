const { test } = require('node:test');
const assert = require('node:assert/strict');
const { cluster } = require('./hcluster.js');

const sets = new Map([...Array(30)].map((_, i) => [`p${String(i).padStart(2, '0')}`,
  [['a', 'b'], ['c', 'd'], ['e', 'f']][i % 3].concat(i % 5 ? [] : ['x'])]));

test('patients with the same codes are grouped, the same way each time', () => {
  const { groups, sampled } = cluster(sets, { groups: 3 });
  assert.equal(sampled, false);
  assert.deepEqual(groups.map((g) => g.length), [10, 10, 10]);
  for (const g of groups) assert.equal(new Set(g.map((id) => Number(id.slice(1)) % 3)).size, 1);
  assert.deepEqual(cluster(sets, { groups: 3 }).groups, groups);
});
