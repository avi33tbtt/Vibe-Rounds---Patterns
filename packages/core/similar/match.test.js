const { test } = require('node:test');
const assert = require('node:assert/strict');
const { matchGroup } = require('./match.js');

const diagnosis = (code, exclude) => ({ lens: 'diagnosis', system: 's', code, ...(exclude && { exclude }) });
const person = (id, ...codes) => ({ id, found: codes.map((code) => ({ system: 's', code, group: 'diagnosis' })) });
const people = [person('p3', 'c'), person('p1', 'a', 'b', 'c'), person('p2', 'a', 'x'), person('p4')];
const ids = (request) => matchGroup(people, request).map((p) => p.id);
const abc = [diagnosis('a'), diagnosis('b'), diagnosis('c')];

test('All, Any and at least k, with why each patient matched', () => {
  assert.deepEqual(ids({ mode: 'all', features: abc }), ['p1']);
  assert.deepEqual(ids({ mode: 'any', features: abc }), ['p1', 'p2', 'p3']);
  assert.deepEqual(ids({ mode: 'atLeast', k: 2, features: abc }), ['p1']);
  assert.deepEqual(matchGroup(people, { mode: 'any', features: abc })[1], { id: 'p2', matched: [0] });
});

test('exclude drops who has a record; alone it keeps everyone else', () => {
  assert.deepEqual(ids({ mode: 'any', features: [diagnosis('a'), diagnosis('x', true)] }), ['p1']);
  assert.deepEqual(ids({ mode: 'all', features: [diagnosis('a', true)] }), ['p3', 'p4']);
  assert.deepEqual(ids({ mode: 'any', features: [diagnosis('a', true)] }), ['p3', 'p4']);
});

test('an element that is only a number is not a diagnosis or finding', () => {
  const lab = [{ id: 'p', found: [{ system: 's', code: 'a', group: null }] }];
  assert.deepEqual(matchGroup(lab, { mode: 'all', features: [diagnosis('a')] }), []);
});

test('a request that says nothing usable is refused', () => {
  for (const request of [
    { mode: 'some', features: abc }, { mode: 'all', features: [] }, { mode: 'all', features: [{ lens: 'weight' }] },
    { mode: 'all', features: [{ lens: 'diagnosis', system: 's' }] }, { mode: 'atLeast', k: 4, features: abc },
    { mode: 'atLeast', features: abc }, { mode: 'all', features: [{ lens: 'toString' }] },
  ]) assert.throws(() => matchGroup(people, request));
});

test('comorbidity profile: overlap of the whole set, with a cut-off', () => {
  const set = ['a', 'b', 'c'].map((code) => ({ system: 's', code }));
  const profile = (overlap) => ({ mode: 'all', features: [{ lens: 'profile', elements: set, overlap }] });
  // p1 has all three (1), p2 one of them and one other (1 of 4), p3 one of three.
  assert.deepEqual(ids(profile(1)), ['p1']);
  assert.deepEqual(ids(profile(0.3)), ['p1', 'p3']);
  assert.deepEqual(ids(profile(0.25)), ['p1', 'p2', 'p3']);
  assert.deepEqual(ids(profile(undefined)), ['p1']); // the demo default, 0.5
  assert.deepEqual(ids({ mode: 'all', features: [{ lens: 'profile', elements: set, overlap: 0.3, exclude: true }] }), ['p2', 'p4']);
  for (const overlap of [0, 1.5, 'x']) assert.throws(() => ids(profile(overlap)), /overlap/);
  assert.throws(() => ids({ mode: 'all', features: [{ lens: 'profile', elements: [] }] }), /elements/);
});

test('a required feature is needed whatever the mode (row P13.15)', () => {
  const need = { ...diagnosis('b'), require: true };
  assert.deepEqual(ids({ mode: 'any', features: [diagnosis('a'), diagnosis('c'), need] }), ['p1']);
  assert.deepEqual(ids({ mode: 'all', features: [need] }), ['p1']);
  assert.throws(() => matchGroup(people, { mode: 'atLeast', k: 2, features: [diagnosis('a'), need] }));
});
