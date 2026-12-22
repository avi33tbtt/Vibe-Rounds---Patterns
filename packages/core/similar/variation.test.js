const { test } = require('node:test');
const assert = require('node:assert/strict');
const { variationOf } = require('./variation.js');

const rows = (codes, group = 'diagnosis') => codes.map((code) => ({ system: 's', code, group }));
// 40 patients; the group is the first 20, all with "a". b: 15 in the group, 5 outside. c: the first few.
const batch = (withC) => Array.from({ length: 40 }, (_, i) => ({
  id: `p${String(i).padStart(2, '0')}`,
  found: [
    ...rows(i < 20 ? ['a'] : []),
    ...rows(i < 15 || (i >= 20 && i < 25) ? ['b'] : []),
    ...rows(i < withC ? ['c'] : []),
    ...rows(i >= 10 && i < 20 ? ['f'] : [], 'finding'),
  ],
}));
const people = batch(6);
const group = people.slice(0, 20).map((p) => p.id);
const used = [{ system: 's', code: 'a' }];
const made = variationOf(people, group, used);
const sets = (result) => result.combinations.map((c) => [c.elements.map((e) => e.code), c.patients]);

test('group beside batch, biggest gap first, matching elements left out, small cells not listed', () => {
  assert.equal(made.patients, 20);
  assert.deepEqual(made.comorbidities.map((c) => [c.code, c.patients, c.share, c.batchPatients, c.batchShare]),
    [['b', 15, 0.75, 20, 0.5], ['f', 10, 0.5, 10, 0.25], ['c', 6, 0.3, 6, 0.15]]);
});

test('how many each has, and common diagnosis sets without findings', () => {
  // 6 have b and c, 4 b only, 5 b and finding f, 5 finding f only.
  assert.deepEqual(made.perPatient.map((b) => b.patients), [0, 9, 11, 0, 0, 0]);
  assert.deepEqual(sets(made), [[['b'], 9], [['b', 'c'], 6], [[], 5]]);
});

test('a set is left out when an element total less the shown sets would give away under 5 (ND-2)', () => {
  // 3 have b and c, and are hidden. b is listed with 15, so "b only, 12" would give the 3 away.
  assert.deepEqual(sets(variationOf(batch(3), group, used)), []);
});

test('a group under 5 patients gives no figures', () => {
  assert.deepEqual(variationOf(people, group.slice(0, 4)), { patients: '<5' });
});

test('age and sex: the lens, and the group beside the batch with small parts hidden (row P13.12)', () => {
  const { demographicsOf } = require('./variation.js');
  const { matchGroup } = require('./match.js');
  const people = Array.from({ length: 30 }, (_, i) => ({
    id: `p${String(i).padStart(2, '0')}`, found: [],
    person: { sex: i < 15 ? 'female' : i < 28 ? 'male' : 'unknown', ageBand: i < 10 ? 'under 40' : '40 to 64' },
  }));
  const group = matchGroup(people, { mode: 'all', features: [{ lens: 'ageSex', sex: 'female', band: 'under 40' }] });
  assert.equal(group.length, 10);
  assert.throws(() => matchGroup(people, { mode: 'all', features: [{ lens: 'ageSex' }] }));
  assert.throws(() => matchGroup(people, { mode: 'all', features: [{ lens: 'ageSex', sex: 'unknown' }] }));
  const { sex, age } = demographicsOf(people, group.map((p) => p.id));
  assert.deepEqual(age.map((r) => [r.name, r.patients, r.batchPatients]), [['under 40', 10, 10], ['40 to 64', 0, 20]]);
  // Two unknown: hidden, and another name with them.
  assert.equal(sex.find((r) => r.name === 'unknown').patients, null);
  assert.equal(sex.filter((r) => r.patients === null).length, 2);
});
