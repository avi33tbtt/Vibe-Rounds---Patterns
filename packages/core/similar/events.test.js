const { test } = require('node:test');
const assert = require('node:assert/strict');
const { matchGroup } = require('./match.js');

const event = (code, time, timeKind = 'onset') => ({ system: 's', code, time, timeKind });
const person = (id, birth, ...events) => ({ id, birth, found: [], events });
const people = [
  person('a', '1970-06-01', event('x', '2020-01-01'), event('y', '2020-03-01', 'recorded')),
  person('b', '2000-01-01', event('y', '2020-01-01'), event('x', '2021-01-01')),
  person('c', undefined, event('x', '2020-01-01'), event('y', '2020-01-01')),
  person('d', '1970-01-01', event('x', null)),
];
const ids = (feature) => matchGroup(people, { mode: 'all', features: [feature] }).map((p) => p.id);
const xy = ['x', 'y'].map((code) => ({ system: 's', code }));

test('treatment counts undated records; sequence needs later days, within a window', () => {
  assert.deepEqual(ids({ lens: 'treatment', system: 's', code: 'x' }), ['a', 'b', 'c', 'd']);
  assert.deepEqual(ids({ lens: 'sequence', elements: xy }), ['a']);
  assert.deepEqual(ids({ lens: 'sequence', elements: xy, within: 30 }), []);
  assert.deepEqual(ids({ lens: 'sequence', elements: [...xy].reverse() }), ['b']);
  const [first] = matchGroup(people, { mode: 'all', features: [{ lens: 'sequence', elements: xy }] });
  assert.deepEqual(first.used[0].map((e) => e.timeKind), ['onset', 'recorded']);
});

test('age at first record needs a birth date and a dated record', () => {
  const at = { lens: 'ageAtFirst', system: 's', code: 'x', min: 45, max: 55 };
  assert.deepEqual(ids(at), ['a']);
  assert.deepEqual(ids({ ...at, min: 21, max: 21 }), ['b']);
  for (const bad of [{ ...at, min: 60 }, { ...at, max: undefined }, { lens: 'sequence', elements: xy.slice(1) },
    { lens: 'sequence', elements: xy, within: 0 }]) assert.throws(() => ids(bad));
});
