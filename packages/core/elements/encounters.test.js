const { test } = require('node:test');
const assert = require('node:assert/strict');
const { startEncounters, addEncounters, finishEncounters } = require('./encounters.js');

test('encounter bands keep none apart and hide small groups', () => {
  const counts = addEncounters(startEncounters(), [...Array(6).fill(0), ...Array(7).fill(1), ...Array(8).fill(3), 4, 10]);
  // The two single-patient bands add up to 2, so the next smallest (6) is hidden with them.
  assert.deepEqual(finishEncounters(counts), { total: 23, bands: { none: null, one: 7, few: 8, several: null, many: null } });
  assert.equal(finishEncounters(startEncounters()).total, '<5');
});

test('small bands are kept only when asked shown (ND-57)', () => {
  const counts = addEncounters(startEncounters(), [0, 1, 1]);
  assert.deepEqual(finishEncounters(counts), { total: '<5', bands: null });
  assert.deepEqual(finishEncounters(counts, true), { total: 3, bands: { none: 1, one: 2, few: 0, several: 0, many: 0 } });
});
