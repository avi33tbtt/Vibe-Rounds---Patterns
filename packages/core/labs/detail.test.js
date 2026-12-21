const { test } = require('node:test');
const assert = require('node:assert/strict');
const { labDetail } = require('./detail.js');

test('lab values stay per unit, flags come from the source, small groups give nothing', () => {
  const record = (i, value, unit, code) => ({
    patient: `p${i}`, value, unit, flag: code && { interpretation: [{ coding: [{ code }] }] },
  });
  const [g, mg] = labDetail([
    ...Array.from({ length: 3 }, (_, i) => record(i, 1, 'g')),
    ...Array.from({ length: 20 }, (_, i) => record(i, i + 1, 'mg', i < 10 ? 'H' : undefined)),
  ]);
  assert.deepEqual(g, { unit: 'g', patients: '<5', records: null, spread: null, flags: null });
  assert.deepEqual(mg.spread, { low: 1, median: 10, high: 19 });
  assert.deepEqual(mg.flags.map((f) => [f.source, f.flag, f.patients]), [['none', null, 10], ['result flag', 'H', 10]]);
});
