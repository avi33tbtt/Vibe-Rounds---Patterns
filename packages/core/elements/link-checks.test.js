const { test } = require('node:test');
const assert = require('node:assert/strict');
const { startChecks, addChecks, finishChecks } = require('./link-checks.js');

const A = { system: 's', code: 'A' };
const B = { system: 's', code: 'B' };
const row = (code, days, records = days.length || 1) => ({ system: 's', code, timeKind: 'onset', records, days });
const group = (name, n, rows) => Array.from({ length: n }, (_, i) => [`${name}${i}`, rows]);

test('link checks count missing days, same day or encounter, follow-up and heavy users', () => {
  const byPatient = new Map([
    ...group('day', 5, [row('A', ['2020-01-01']), row('B', ['2020-01-01'])]),
    ...group('stay', 5, [row('A', ['2020-01-01']), row('B', ['2020-01-03']), row('C', ['2021-06-01'], 20)]),
    ...group('undated', 5, [row('A', ['2020-01-01']), row('B', [])]),
    ...group('only', 5, [row('A', ['2020-01-01'])]),
    ...group('none', 5, [row('C', ['2020-01-01'])]),
  ]);
  const stays = new Map(group('stay', 5, [{ start: '2020-01-01', end: '2020-01-05' }]));
  const found = finishChecks(addChecks(startChecks(), byPatient, stays, A, B));
  assert.deepEqual([found.both, found.undated, found.together],
    [{ n: 15, of: 25 }, { n: 5, of: 15 }, { n: 10, of: 10 }]);
  assert.deepEqual(found.followUp, { withSecond: { n: 5, of: 15 }, without: { n: 0, of: 5 } });
  assert.deepEqual([found.heavy.all, found.heavy.shareAll, found.heavy.shareWithout],
    [{ n: 5, of: 25 }, { n: 15, of: 20 }, { n: 10, of: 15 }]);
});

test('link checks hide any count that is, or leaves, a small group', () => {
  const byPatient = new Map([
    ...group('both', 3, [row('A', ['2020-01-01']), row('B', ['2020-01-01'])]),
    ...group('only', 9, [row('A', ['2020-01-01'])]),
  ]);
  const found = finishChecks(addChecks(startChecks(), byPatient, new Map(), A, B));
  assert.deepEqual([found.both, found.undated, found.together], [null, null, null]);
});

test('link checks asked shown give small counts, marked (ND-57)', () => {
  const byPatient = new Map([
    ...group('both', 3, [row('A', ['2020-01-01']), row('B', ['2020-01-01'])]),
    ...group('only', 9, [row('A', ['2020-01-01'])]),
  ]);
  const found = finishChecks(addChecks(startChecks(), byPatient, new Map(), A, B), true);
  assert.equal(found.open, true);
  assert.deepEqual([found.both, found.together], [{ n: 3, of: 12, small: true }, { n: 3, of: 3, small: true }]);
});
