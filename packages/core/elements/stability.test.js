const { test } = require('node:test');
const assert = require('node:assert/strict');
const { startStability, addStability, finishStability } = require('./stability.js');

const A = { system: 's', code: 'A' };
const B = { system: 's', code: 'B' };
const run = (groups) => {
  const byPatient = new Map(groups.flatMap(([n, ...codes], g) =>
    Array.from({ length: n }, (_, i) => [`${g}-${i}`, codes.map((code) => ({ system: 's', code }))])));
  return finishStability(addStability(startStability(), byPatient, A, B)).result;
};

test('a strong link holds in every split and needs many patients removed', () => {
  const groups = [[80, 'A', 'B'], [20, 'A'], [20, 'B'], [80, 'C']];
  const found = run(groups);
  assert.equal(found.difference.toFixed(2), '0.60');
  assert.deepEqual([found.held, found.splits, found.both], [20, 20, 80]);
  // Without k of the 80: (80 - k) / (100 - k) = 0.2 at k = 75.
  assert.equal(found.needed, 75);
  assert.ok(found.low > 0 && found.low <= 0.6 && found.high >= 0.6);
  assert.deepEqual(run(groups), found);
});

test('a link carried by few patients says so, and small groups give nothing', () => {
  assert.equal(run([[12, 'A', 'B'], [38, 'A'], [10, 'B'], [40, 'C']]).needed, '<5');
  assert.equal(run([[30, 'A', 'B'], [9, 'A'], [50, 'C']]), null);
});

test('a small cell is given and marked only when asked shown, and the least per side stays (ND-57)', () => {
  const state = startStability();
  state.all = [38, 2, 10, 30];
  state.halves = state.halves.map(() => [19, 1, 5, 15]);
  assert.equal(finishStability(state).result, null);
  const open = finishStability(state, true);
  assert.deepEqual([open.open, open.result.small, open.result.both], [true, true, 38]);
  state.all = [30, 2, 10, 30];
  assert.equal(finishStability(state, true).result, null);
});
