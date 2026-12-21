const { test } = require('node:test');
const assert = require('node:assert/strict');
const { startSequences, addSequences, finishSequences } = require('./sequences.js');

test('overlap and paths name their time kind, keep same day together and hide small groups', () => {
  const chosen = [{ system: 's', code: 'A' }, { system: 's', code: 'B' }];
  const present = new Map();
  const dated = new Map();
  const add = (name, n, ...rows) => {
    for (let i = 0; i < n; i++) {
      present.set(`${name}${i}`, rows.map(([code]) => ({ system: 's', code })));
      dated.set(`${name}${i}`, rows.map(([code, start, timeKind = 'onset']) => ({ system: 's', code, start, timeKind })));
    }
  };
  add('ab', 7, ['A', '2020-01-01'], ['B', '2020-02-01', 'effective']);
  add('same', 6, ['A', '2020-01-01'], ['B', '2020-01-01']);
  add('year', 2, ['A', '2020'], ['B', '2020-02-01']);
  add('a', 9, ['A', '2020-01-01']);
  const result = finishSequences(addSequences(startSequences(), present, dated, chosen));
  assert.equal(result.any, 24);
  assert.deepEqual(result.sets, { shown: [{ of: [0, 1], patients: 15 }, { of: [0], patients: 9 }], hidden: 0 });
  // The 2 unordered are hidden, so the smallest path (6) goes with them.
  assert.equal(result.unordered, null);
  assert.deepEqual(result.paths, { hidden: 2, shown: [
    { of: [[{ element: 0, kind: 'onset' }]], patients: 9 },
    { of: [[{ element: 0, kind: 'onset' }], [{ element: 1, kind: 'effective' }]], patients: 7 }] });
});

test('a small path cannot be worked out from its overlap total', () => {
  const chosen = [{ system: 's', code: 'A' }, { system: 's', code: 'B' }];
  const present = new Map();
  const dated = new Map();
  const add = (name, n, ...rows) => {
    for (let i = 0; i < n; i++) {
      present.set(`${name}${i}`, rows.map(([code]) => ({ system: 's', code })));
      dated.set(`${name}${i}`, rows.map(([code, start]) => ({ system: 's', code, start, timeKind: 'onset' })));
    }
  };
  add('ab', 13, ['A', '2020-01-01'], ['B', '2020-02-01']);
  add('year', 2, ['A', '2020'], ['B', '2020-02-01']);
  add('a', 3, ['A', '2020-01-01']);
  const result = finishSequences(addSequences(startSequences(), present, dated, chosen));
  // 15 have both and 2 of them are unordered: the 13 is hidden too.
  assert.deepEqual([result.paths.shown, result.unordered], [[], null]);
});
