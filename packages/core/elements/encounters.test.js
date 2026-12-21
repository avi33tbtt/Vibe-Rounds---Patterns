const { test } = require('node:test');
const assert = require('node:assert/strict');
const { startEncounters, addEncounters, finishEncounters } = require('./encounters.js');

test('encounter bands keep none apart and hide small groups', () => {
  const counts = addEncounters(startEncounters(), [...Array(6).fill(0), ...Array(7).fill(1), ...Array(8).fill(3), 4, 10]);
  // The two single-patient bands add up to 2, so the next smallest (6) is hidden with them.
  assert.deepEqual(finishEncounters(counts), { total: 23, bands: { none: null, one: 7, few: 8, several: null, many: null } });
  assert.equal(finishEncounters(startEncounters()).total, '<5');
});
