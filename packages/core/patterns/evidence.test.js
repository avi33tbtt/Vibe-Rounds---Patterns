const { test } = require('node:test');
const assert = require('node:assert/strict');
const { evidenceOf, evidenceFromStates } = require('./evidence.js');
const { crudeStatistics, STATES, wilson } = require('./statistics.js');
const { generateCohort } = require('./cohort.js');
const { definePattern } = require('./definition.js');
const { outcomeOf } = require('./outcome.js');

const { definition } = definePattern({ a: { system: 's', code: '1' }, b: { system: 's', code: '2' } });
const A = '2020-01-01';
// A patient who ends in the given state under the demo rules (window 90, follow-up 90).
const patient = {
  'B after A': { a: [A], b: ['2020-02-01'], lastSeen: '2021-01-01' },
  'no B recorded': { a: [A], b: [], lastSeen: '2021-01-01' },
  'B before A': { a: [A], b: ['2019-06-01'], lastSeen: '2021-01-01' },
  'same time': { a: [A], b: [A], lastSeen: '2021-01-01' },
  'insufficient follow-up': { a: [A], b: [], lastSeen: '2020-02-01' },
  unknown: { a: [''], b: [], lastSeen: '2021-01-01' },
};
const cohortOf = (counts) => STATES.flatMap((s) => Array(counts[s] ?? 0).fill(patient[s]));
const cell = (...n) => Object.fromEntries(STATES.map((s, i) => [s, n[i] ?? 0]));

test('every state is built the way the table says', () => {
  const rule = { windowDays: 90, minFollowUpDays: 90 };
  const result = crudeStatistics(cohortOf(cell(1, 1, 1, 1, 1, 1)).map((p) => outcomeOf(p, rule)));
  assert.deepEqual(result.counts, cell(1, 1, 1, 1, 1, 1));
});

test('counts under 5 are hidden, the rest and the share are shown (ND-2)', () => {
  const result = evidenceOf(cohortOf(cell(12, 10, 3, 0, 5, 0)), definition);
  assert.equal(result.patientsWithA, 30);
  assert.deepEqual(result.counts, {
    'B after A': 12, 'no B recorded': 10, 'B before A': '<5', 'same time': '<5', 'insufficient follow-up': 5, unknown: '<5',
  });
  assert.equal(result.share, 12 / 30);
  assert.deepEqual(result.interval, wilson(12, 30));
  assert.equal(result.someHidden, true);
  assert.ok(result.limits.length > 0);
});

test('one hidden cell is not left to be worked out from the total', () => {
  const result = evidenceOf(cohortOf(cell(10, 8, 7, 5, 5, 3)), definition);
  assert.equal(result.counts.unknown, '<5');
  assert.equal(result.counts['same time'], '<5'); // the smallest other cell, first in order on a tie
  assert.equal(result.counts['B after A'], 10); // the one the share needs stays
  assert.equal(result.share, 10 / 38);
});

test('hiding "B after A" hides the share and interval too', () => {
  const result = evidenceOf(cohortOf(cell(3, 10, 7, 0, 0, 0)), definition);
  assert.equal(result.counts['B after A'], '<5');
  assert.equal(result.share, null);
  assert.equal(result.interval, null);
});

test('under 5 patients with A, nothing but the limits is shown', () => {
  const result = evidenceOf(cohortOf(cell(2, 1)), definition);
  assert.equal(result.patientsWithA, '<5');
  assert.ok(Object.values(result.counts).every((c) => c === '<5'));
  assert.equal(result.share, null);
  assert.equal(JSON.stringify(result).includes('0.66'), false);
  assert.equal(evidenceOf([], definition).patientsWithA, '<5');
});

test('on any cohort no shown count is under 5 and no single cell can be worked out', () => {
  for (const scenario of ['planted', 'null', 'confounded']) {
    for (const patients of [10, 40, 200, 2000]) {
      const { patients: list } = generateCohort({ scenario, patients, seed: patients });
      const result = evidenceOf(list, definition);
      const cells = Object.values(result.counts);
      assert.ok(cells.every((c) => c === '<5' || c >= 5), `${scenario} ${patients}`);
      assert.notEqual(cells.filter((c) => c === '<5').length, 1, `${scenario} ${patients} leaves one cell to subtract`);
    }
  }
});

test('on a large cohort the shown share is the crude share', () => {
  const { patients } = generateCohort({ scenario: 'planted', patients: 4000, seed: 5 });
  const result = evidenceOf(patients, definition);
  assert.equal(result.someHidden, true); // "same time" and "unknown" are empty, so they are hidden
  assert.equal(result.share, result.counts['B after A'] / result.patientsWithA);
});

test('a pattern with absent steps counts the excluded state, in the total and masked like the rest (ND-49, ND-2)', () => {
  const absent = { absent: [{ after: 0 }] };
  const states = (counts) => Object.entries(counts).flatMap(([state, n]) => Array(n).fill(state));
  const full = evidenceFromStates(states({ 'B after A': 20, 'no B recorded': 10, 'excluded element recorded': 8 }), absent);
  assert.deepEqual([full.patientsWithA, full.counts['excluded element recorded'], full.share], [38, 8, 20 / 38]);
  assert.match(full.limits.at(-1), /not proof/);
  // One small state takes a second with it, so the total gives neither away.
  const zeros = { 'B before A': 6, 'same time': 6, 'insufficient follow-up': 6, unknown: 6 };
  const small = evidenceFromStates(states({ 'B after A': 20, 'no B recorded': 9, 'excluded element recorded': 3, ...zeros }), absent);
  assert.deepEqual([small.counts['excluded element recorded'], small.counts['B before A'], small.counts['no B recorded']], ['<5', '<5', 9]);
  // Without absent steps the result has the six states, and does not accept the seventh.
  assert.equal('excluded element recorded' in evidenceFromStates(states({ 'B after A': 20 })).counts, false);
  assert.throws(() => evidenceFromStates(['excluded element recorded']), /Unknown outcome state/);
});
