import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadFixture } from './load.ts';
import { patient } from './syn001.ts';

test('the fixture loads; a repeated id or a missing patient is refused', () => {
  assert.equal(loadFixture().length, 246); // 245 records and the patient
  const bundle = (...resources: typeof patient[]) => ({ resourceType: 'Bundle', entry: resources.map((resource) => ({ resource })) });
  assert.throws(() => loadFixture(bundle(patient, patient)), /share the id/);
  assert.throws(() => loadFixture(bundle({ resourceType: 'Condition', id: 'x' })), /no patient/);
});
