const { test } = require('node:test');
const assert = require('node:assert/strict');
const { cleanSplit, sideOf, splitViewOf } = require('./split.js');

const thing = (code, group = 'diagnosis') => ({ system: 's', code, group });
// 30 members: 15 female, 13 male, 2 unknown. a: the first 10. rare: one female.
const members = Array.from({ length: 30 }, (_, i) => ({
  found: [...(i < 10 ? [thing('a')] : []), ...(i === 0 ? [thing('rare')] : [])], treatments: [thing('m', 'treatment')],
  side: i < 15 ? 'female' : i < 28 ? 'male' : 'unknown',
}));

test('sides beside each other, with small sides and rows hidden', () => {
  const view = splitViewOf(members, { by: 'sex' });
  // The 2 unknown are hidden, and the next smallest side with them.
  assert.deepEqual(view.sides.map((s) => [s.name, s.patients]), [['female', 15], ['male', null], ['unknown', null]]);
  assert.deepEqual(view.rows.map((r) => r.code), ['a', 'm']);
  assert.deepEqual(view.rows[0].cells.map((c) => c.patients), [10, null, null]);
  assert.equal(splitViewOf(members.slice(0, 4), { by: 'sex' }), null);
});

test('which side a member is on, and what a split must say', () => {
  const lab = { system: 's', code: 'n', value: 9, unit: null, time: '2020-01-01', timeKind: 'effective',
    flag: { interpretation: [{ coding: [{ code: 'H' }] }] } };
  const member = { found: [thing('a')], treatments: [], person: { sex: 'male', ageBand: '40 to 64' }, labs: [lab] };
  assert.equal(sideOf(member, { by: 'element', system: 's', code: 'a' }), 'has a record');
  assert.equal(sideOf(member, { by: 'element', system: 's', code: 'b' }), 'no record');
  assert.equal(sideOf(member, { by: 'age' }), '40 to 64');
  assert.equal(sideOf(member, { by: 'flag', system: 's', code: 'n' }), 'latest high');
  assert.equal(sideOf(member, { by: 'flag', system: 's', code: 'z' }), 'not judged or no result');
  assert.deepEqual(cleanSplit({ by: 'sex', code: 'x' }), { by: 'sex' });
  assert.equal(cleanSplit(undefined), undefined);
  assert.throws(() => cleanSplit({ by: 'weight' }));
  assert.throws(() => cleanSplit({ by: 'flag' }));
});
