import { test } from 'node:test';
import assert from 'node:assert/strict';
import { conditionsAndMedications } from './syn001.ts';

test('parts A to H: record counts, one exact repeat, one zero-length, one unidentified', () => {
  const all = conditionsAndMedications();
  const meds = all.filter((r) => r.resourceType === 'MedicationRequest');
  assert.equal(all.length - meds.length, 9);
  assert.equal(meds.length, 7);
  assert.equal(new Set(meds.map(({ id: _id, ...rest }) => JSON.stringify(rest))).size, 6);
  assert.deepEqual(meds.find((r) => r.id === 'E-2')?.dispenseRequest,
    { validityPeriod: { start: '2021-03-17', end: '2021-03-17' } });
  assert.equal(meds.filter((r) => !(r.medicationCodeableConcept as { coding?: unknown }).coding).length, 1);
});
