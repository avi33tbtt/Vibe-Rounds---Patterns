const { test } = require('node:test');
const assert = require('node:assert/strict');
const { startTiming, addTiming, finishTiming, addFollowUp, finishFollowUp } = require('./timing.js');

test('timing counts order and gaps from first records, keeps time kinds apart and hides small cells', () => {
  const row = (code, start, timeKind = 'onset') => ({ system: 's', code, timeKind, start });
  // 12 patients with A. B: 6 ten days after (a later repeat is ignored), 6 the year before. C: in 2.
  // D: recorded under another time kind, with only a year for A's year.
  const patients = Array.from({ length: 12 }, (_, i) => [`p${i}`, [
    row('A', '2020-03-01'),
    row('B', i < 6 ? '2020-03-11' : '2019-01-01'),
    row('B', '2024-01-01'),
    ...(i < 2 ? [row('C', '2021-01-01')] : []),
    row('D', '2020', 'recorded'),
  ]]);
  const timing = startTiming();
  for (const slice of [patients.slice(0, 5), patients.slice(5)]) {
    addTiming(timing, new Map(slice), { system: 's', code: 'A' });
  }
  const [b, c, d] = finishTiming(timing);
  assert.deepEqual(b.states, { before: 6, same: 0, after: 6, unknown: 0 });
  assert.deepEqual(b.gaps.after, { under30: 6, under365: 0, more: 0, unknown: 0 });
  assert.deepEqual(b.gaps.before, { under30: 0, under365: 0, more: 6, unknown: 0 });
  assert.deepEqual([c.patients, c.states, c.gaps], ['<5', null, { before: null, after: null }]);
  assert.deepEqual([d.fromKind, d.toKind, d.states.unknown], ['onset', 'recorded', 12]);
});

test('follow-up runs from the selected element to the last record of the same time kind', () => {
  const row = (code, start, last = start, timeKind = 'onset') => ({ system: 's', code, timeKind, start, last });
  const patients = (n, rows) => Array.from({ length: n }, (_, i) => [`${rows[0].start}-${i}`, rows]);
  const timing = addFollowUp(startTiming(), new Map([
    ...patients(5, [row('A', '2020-01-01'), row('B', '2019-01-01', '2022-01-01')]),
    ...patients(6, [row('A', '2021-01-01'), row('B', '2030-01-01', '2030-01-01', 'recorded')]),
  ]), { system: 's', code: 'A' });
  assert.deepEqual(finishFollowUp(timing), [{ timeKind: 'onset', bands: { unknown: 0, none: 6, under365: 0, more: 5 } }]);
});

test('small parts and groups are kept only when asked shown (ND-57)', () => {
  const [a, b] = [{ system: 's', code: 'A' }, { system: 's', code: 'B' }];
  const row = (e, start) => ({ ...e, timeKind: 'onset', start, last: start });
  const found = addTiming(startTiming(), new Map([['p', [row(a, '2020-01-01'), row(b, '2020-01-05')]]]), a);
  addFollowUp(found, new Map([['p', [row(a, '2020-01-01')]]]), a);
  assert.deepEqual([finishTiming(found)[0].patients, finishTiming(found)[0].states], ['<5', null]);
  const [open] = finishTiming(found, true);
  assert.deepEqual([open.patients, open.states.after, open.gaps.after.under30], [1, 1, 1]);
  assert.deepEqual([finishFollowUp(found)[0].bands, finishFollowUp(found, true)[0].bands.none], [null, 1]);
});
