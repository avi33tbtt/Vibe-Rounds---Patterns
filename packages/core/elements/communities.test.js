const { test } = require('node:test');
const assert = require('node:assert/strict');
const { pickLinked, startPairs, addPairs, findGroups } = require('./communities.js');

test('connected groups name the bridge, need 5 patients for a join and take only raised links', () => {
  const e = (code) => ({ system: 's', code });
  const found = { elements: [{ ...e('B'), share: 0.5, baseRate: 0.2 }, { ...e('low'), share: 0.1, baseRate: 0.5 },
    { ...e('hidden'), share: null, baseRate: 0.1 }] };
  assert.deepEqual(pickLinked(found), { linked: [e('B')], available: 1 });
  const linked = ['B', 'C', 'D', 'E'].map(e);
  const byPatient = new Map();
  const add = (name, n, codes) => {
    for (let i = 0; i < n; i++) byPatient.set(`${name}${i}`, ['A', ...codes].map(e));
  };
  add('bc', 6, ['B', 'C']);
  add('cd', 6, ['C', 'D']);
  add('e', 4, ['E', 'B']);
  add('none', 20, []);
  const { groups, joins, pairs } = findGroups(addPairs(startPairs(linked), byPatient, e('A'), linked), linked);
  assert.equal(pairs, 6);
  assert.deepEqual(joins, [['s|B', 's|C'], ['s|C', 's|D']]);
  assert.deepEqual(groups.map((g) => g.map((m) => `${m.code}${m.bridge ? '*' : ''}`)), [['B', 'C*', 'D'], ['E']]);
});
