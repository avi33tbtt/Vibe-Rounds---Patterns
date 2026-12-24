const { test } = require('node:test');
const assert = require('node:assert/strict');
const { startSurvival, addSurvival, finishSurvival } = require('./survival.js');

const row = (code, start, last = start, timeKind = 'onset') => ({ system: 's', code, timeKind, start, last });
const A = { system: 's', code: 'A' };
const B = { system: 's', code: 'B' };
const run = (groups) => {
  const patients = groups.flatMap(([n, rows], g) => Array.from({ length: n }, (_, i) => [`${g}-${i}`, rows]));
  return finishSurvival(addSurvival(startSurvival(), new Map(patients), A, B)).curves;
};
const a = row('A', '2020-01-01');

test('survival matches a hand-worked Kaplan-Meier with censoring and leaves out what cannot be timed', () => {
  // 20 followed: 5 outcomes on day 10, 5 censored on day 20, 5 outcomes on day 30, 5 censored on day 40.
  const [onset] = run([
    [5, [a, row('B', '2020-01-11')]],
    [5, [a, row('C', '2020-01-21')]],
    [5, [a, row('B', '2020-01-31')]],
    [5, [a, row('C', '2020-02-10')]],
    [6, [a, row('B', '2019-01-01')]],
    [5, [a, row('B', '2020')]],
  ]);
  assert.deepEqual([onset.patients, onset.excluded], [20, { already: 6, unknown: 5 }]);
  assert.deepEqual(onset.points.map((p) => [p.day, p.events, p.censored, p.atRisk]), [[10, 5, 0, 15], [30, 5, 5, 5]]);
  assert.equal(onset.points[0].survival, 0.75);
  assert.ok(Math.abs(onset.points[1].survival - 0.375) < 1e-12);
  // Log-log interval at S = 0.75, n = 20: about 0.500 to 0.887.
  assert.ok(Math.abs(onset.points[0].low - 0.5) < 0.01 && Math.abs(onset.points[0].high - 0.887) < 0.01);
});

test('survival gives no curve under 20 patients and no point that would show a small group', () => {
  assert.deepEqual(run([[19, [a, row('B', '2020-01-11')]]]),
    [{ timeKind: 'onset', patients: null, excluded: null, points: [] }]);
  // 2 censored before the outcomes: nothing at day 10, one point once the censored number is large enough.
  const [onset] = run([[2, [a]], [10, [a, row('B', '2020-01-11')]], [10, [a, row('C', '2020-02-01')]]]);
  assert.deepEqual(onset.points.map((p) => [p.day, p.events, p.censored, p.atRisk]), [[31, 10, 12, 0]]);
});

test('small points and exclusions are given only when asked shown (ND-57)', () => {
  const groups = [[18, [a, row('C', '2020-02-01')]], [2, [a, row('B', '2020-01-11')]], [1, [a, row('B', '2019-01-01')]]];
  const patients = groups.flatMap(([n, rows], g) => Array.from({ length: n }, (_, i) => [`${g}-${i}`, rows]));
  const state = addSurvival(startSurvival(), new Map(patients), A, B);
  assert.deepEqual([finishSurvival(state).curves[0].points, finishSurvival(state).curves[0].excluded], [[], null]);
  const open = finishSurvival(state, true);
  const [curve] = open.curves;
  assert.deepEqual([open.open, curve.excluded, curve.points.map((p) => [p.day, p.events, p.atRisk])],
    [true, { already: 1, unknown: 0 }, [[10, 2, 18]]]);
});
