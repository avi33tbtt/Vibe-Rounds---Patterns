const { test } = require('node:test');
const assert = require('node:assert/strict');
const { groupReport } = require('./group-report.js');

const sets = new Map([...Array(63)].map((_, i) => [`p${String(i).padStart(2, '0')}`,
  i >= 60 ? ['z'] : [['a', 'b'], ['c', 'd']][i % 2].concat(i < 4 ? ['rare'] : [])]));

test('profiles give sizes and shares, and hide what is small', () => {
  for (const way of ['clusters', 'topics']) {
    const report = groupReport(sets, { way, groups: 3 });
    assert.ok(report.groups.every((g) => g.patients >= 5));
    assert.ok(!report.codes.includes('rare'));
    assert.deepEqual([...report.codes].sort().filter((c) => 'abcd'.includes(c)), ['a', 'b', 'c', 'd']);
  }
  const report = groupReport(sets, { groups: 3 });
  assert.equal(report.hiddenGroups, 1); // the three patients with only z
  assert.equal(report.used, null);
  assert.ok(!report.codes.includes('z'));
});
