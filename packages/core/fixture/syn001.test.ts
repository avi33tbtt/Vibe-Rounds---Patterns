import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildFixture, conditionsAndMedications } from './syn001.ts';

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

test('the Bundle matches the expected counts in the design', () => {
  const resources = buildFixture().entry.map((e) => e.resource).filter((r) => r.resourceType !== 'Patient');
  const counts: Record<string, number[]> = {};
  for (const type of new Set(resources.map((r) => r.resourceType))) {
    const rows = resources.filter((r) => r.resourceType === type);
    const points = new Set(rows.map(({ id: _id, ...rest }) => JSON.stringify(rest)));
    // Elements are system plus code (ND-13); the unidentified record has none.
    const elements = new Set(rows.flatMap((r) => {
      const c = (r.code ?? r.medicationCodeableConcept ?? r.vaccineCode) as { coding?: unknown[] };
      return c.coding ? [JSON.stringify(c.coding[0])] : [];
    }));
    counts[type] = [rows.length, points.size, elements.size];
  }
  assert.deepEqual(counts, {
    Condition: [9, 9, 8], MedicationRequest: [7, 6, 2], Procedure: [12, 12, 7],
    Observation: [215, 215, 3], Immunization: [2, 2, 1],
  });
  assert.equal(resources.findLast((r) => r.id.startsWith('M-'))?.effectiveDateTime, '2024-07-28');
});
