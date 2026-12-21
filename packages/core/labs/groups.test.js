const { test } = require('node:test');
const assert = require('node:assert/strict');
const { startLabGroups, addLabGroups, finishLabGroups } = require('./groups.js');

test('lab groups use one value per patient, keep units apart and give no box under 20', () => {
  const byPatient = new Map();
  for (let i = 1; i <= 20; i++) byPatient.set(`a${i}`, { group: 0, rows: [{ value: i, unit: 'mg' }] });
  byPatient.get('a1').rows.push({ value: 1, unit: 'mg' }, { value: 999, unit: 'mg' });
  for (let i = 0; i < 19; i++) byPatient.set(`b${i}`, { group: 1, rows: [{ value: 5, unit: 'mg' }] });
  byPatient.set('c', { group: 1, rows: [{ value: 5, unit: 'g' }] });
  assert.deepEqual(finishLabGroups(addLabGroups(startLabGroups(), byPatient)), { hidden: 1, units: [{ unit: 'mg', groups: [
    { patients: 20, box: { low: 2, q1: 5, median: 10, q3: 15, high: 18 } }, { patients: '<20', box: null }] }] });
});
