const { test } = require('node:test');
const assert = require('node:assert/strict');
const { pathAfter, startTree, addPath, maskTree } = require('./branches.js');

const rule = { windowDays: 30, minFollowUpDays: 30 };
const path = (records, lastSeen = '2020-12-31', from = '2020-01-01') => pathAfter({ from, records, lastSeen }, rule);

test('a path goes day by day within the window, and says why it stopped (ND-17)', () => {
  assert.deepEqual(path({ b: ['2020-01-05'], a: ['2020-01-05T09:00:00Z', '2020-01-01'], c: ['2020-01-20'] }),
    { keys: [['a', 'b'], ['c']], end: 'nothing more recorded' });
  assert.deepEqual(path({ a: ['2020-03-01'] }), { keys: [], end: 'nothing more recorded' });
  assert.deepEqual(path({}, '2020-01-10'), { keys: [], end: 'insufficient follow-up' });
  assert.deepEqual(path({ a: ['2020-01-05', null] }), { keys: [], end: 'unknown' });
  assert.deepEqual(path({ a: ['2020'] }), { keys: [], end: 'unknown' });
  const deep = path({ a: ['2020-01-02', '2020-01-03', '2020-01-04', '2020-01-05'] });
  assert.deepEqual([deep.keys.length, deep.end], [3, null]);
});

test('counts add up, and no part under 5 is shown or can be worked out (ND-2)', () => {
  const tree = startTree();
  const add = (n, keys, end = 'nothing more recorded') => { for (let i = 0; i < n; i += 1) addPath(tree, { keys, end }); };
  add(20, [['a']]);
  add(8, [['b']]);
  add(6, []);
  add(2, [['c']]); // alone it would be 34 - 20 - 8 - 4 = 2, so the smallest listed part joins it
  const safe = maskTree(tree);
  assert.deepEqual(safe.branches.map((b) => [b.elements, b.patients]), [[['a'], 20], [['b'], 8]]);
  assert.deepEqual([safe.patients, safe.ends, safe.other], [36, [], 8]);
  assert.deepEqual(safe.branches[0].ends, [{ end: 'nothing more recorded', patients: 20 }]);
  assert.deepEqual(maskTree(addPath(startTree(), { keys: [['a']], end: null })).patients, '<5');
});
