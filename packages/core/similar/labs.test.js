const { test } = require('node:test');
const assert = require('node:assert/strict');
const { matchGroup } = require('./match.js');

const flag = (code) => ({ interpretation: [{ coding: [{ code }] }] });
const row = (code, time, value, more) => ({ system: 's', code, time, timeKind: 'effective', value, unit: 'mg', flag: null, ...more });
const person = (id, ...labs) => ({ id, found: [], labs });
const people = [
  // a: 9 then 5. b is high on the same day as a's 9.
  person('p1', row('a', '2020-01-01', 9, { flag: flag('H') }), row('a', '2021-01-01', 5, { flag: flag('N') }),
    row('b', '2020-01-01', 2, { flag: flag('H') })),
  // a: 8 mg, then a higher number in another unit. b is high on another day.
  person('p2', row('a', '2020-01-01', 8, { flag: flag('H') }), row('a', '2022-01-01', 900, { unit: 'g' }),
    row('b', '2021-01-01', 2, { flag: flag('H') })),
  // Only a range, no flag; and a later result dated only when it was recorded.
  person('p3', row('a', '2020-01-01', 3, { flag: { referenceRange: [{ low: { value: 4, unit: 'mg' } }] } }),
    row('a', '2023-01-01', 7, { timeKind: 'recorded' })),
  person('p4'),
];
const ids = (feature) => matchGroup(people, { mode: 'all', features: [feature] }).map((p) => p.id);
const a = { system: 's', code: 'a' };
const value = (more) => ({ lens: 'labValue', ...a, unit: 'mg', pick: 'latest', ...more });
const flagIs = (is, pick = 'latest', more = {}) => ({ lens: 'labFlag', ...a, is, pick, ...more });

test('value band: latest, first, highest or lowest, in one unit only, both ends counting', () => {
  assert.deepEqual(ids(value({ min: 8 })), ['p2']);
  assert.deepEqual(ids(value({ min: 8, pick: 'first' })), ['p1', 'p2']);
  assert.deepEqual(ids(value({ min: 9, pick: 'highest' })), ['p1']);
  assert.deepEqual(ids(value({ max: 3, pick: 'lowest' })), ['p3']);
  assert.deepEqual(ids(value({ min: 3, max: 3 })), ['p3']); // the recorded-only 7 does not count as later
  assert.deepEqual(ids(value({ min: 100, unit: 'g' })), ['p2']);
});

test('flag: from the source flag or stored range, saying which result and date it used', () => {
  assert.deepEqual(ids(flagIs('normal')), ['p1']);
  assert.deepEqual(ids(flagIs('low')), ['p3']);
  assert.deepEqual(ids(flagIs('high', 'first')), ['p1', 'p2']);
  assert.deepEqual(ids(flagIs('high', 'highest', { unit: 'mg' })), ['p1', 'p2']);
  const [first] = matchGroup(people, { mode: 'all', features: [flagIs('normal')] });
  assert.deepEqual(first.used, { 0: [{ ...a, time: '2021-01-01', timeKind: 'effective', value: 5, unit: 'mg' }] });
  // A missing result is not a match, and excluding leaves that patient in.
  assert.deepEqual(ids({ ...flagIs('high', 'first'), exclude: true }), ['p3', 'p4']);
});

test('combination: every lab flagged the same way on one day', () => {
  const both = { lens: 'labCombination', is: 'high', labs: [a, { system: 's', code: 'b' }] };
  assert.deepEqual(ids(both), ['p1']);
  const [found] = matchGroup(people, { mode: 'all', features: [both] });
  assert.deepEqual(found.used[0].map((r) => [r.code, r.time]), [['a', '2020-01-01'], ['b', '2020-01-01']]);
});

test('a lab feature that says nothing usable is refused', () => {
  for (const feature of [
    value({}), value({ min: 5, max: 1 }), value({ min: 'x' }), value({ min: 1, unit: undefined }),
    value({ min: 1, pick: 'middle' }), flagIs('odd'), flagIs('high', 'highest'),
    { lens: 'labCombination', is: 'high', labs: [a] }, { lens: 'labCombination', is: 'high', labs: [a, a] },
  ]) assert.throws(() => ids(feature), /Feature 1 needs/);
});
