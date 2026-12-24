const { test } = require('node:test');
const assert = require('node:assert/strict');
const { startRecurrence, addRecurrence, finishRecurrence } = require('./recurrence.js');

test('recurrence needs a gap within one date kind, keeps unknown apart and hides small groups', () => {
  const byPatient = new Map();
  const add = (name, n, ...rows) => {
    for (let i = 0; i < n; i++) byPatient.set(`${name}${i}`, rows.map(([day, timeKind = 'onset']) => ({ day, timeKind })));
  };
  add('again', 6, ['2020-01-01'], ['2020-03-01']);
  add('close', 7, ['2020-01-01'], ['2020-01-10']);
  add('mixed', 8, ['2020-01-01'], ['2021-06-01', 'recorded']);
  add('year', 2, [null]);
  const result = finishRecurrence(addRecurrence(startRecurrence(), byPatient));
  // The 2 unknown are hidden, so the next smallest group (6) goes too.
  assert.deepEqual(result, { total: 23, states: { within365: null, later: 0, closeOnly: 7, oneDay: 8, unknown: null } });
  assert.equal(finishRecurrence(startRecurrence()).total, '<5');
});

test('small groups are kept only when asked shown (ND-57)', () => {
  const counts = addRecurrence(startRecurrence(), new Map([['p', [{ timeKind: 'onset', day: '2020-01-01' }]]]));
  assert.deepEqual(finishRecurrence(counts), { total: '<5', states: null });
  const open = finishRecurrence(counts, true);
  assert.deepEqual([open.total, open.states.oneDay], [1, 1]);
});
