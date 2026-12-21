const { test } = require('node:test');
const assert = require('node:assert/strict');
const { buildFixture } = require('../fixture/syn001.js');
const { normalise } = require('./normalise.js');

test('the fixture passes whole', () => {
  const { resources, skipped } = normalise(buildFixture());
  assert.deepEqual([resources.length, skipped], [246, {}]);
});

test('unknown types are counted; urn, fullUrl, absolute and Patient/ references resolve', () => {
  const entry = [
    { fullUrl: 'urn:uuid:aaa', resource: { resourceType: 'Patient', id: 'p1' } },
    { resource: { resourceType: 'Organization', id: 'o' } },
    { resource: { resourceType: 'Condition', id: 'c1', subject: { reference: 'urn:uuid:aaa' } } },
    { resource: { resourceType: 'Condition', id: 'c2', subject: { reference: 'https://x.test/fhir/Patient/p1' } } },
    { resource: { resourceType: 'Immunization', id: 'i', patient: { reference: 'Patient/p1' } } },
    { fullUrl: 'urn:uuid:med', resource: { resourceType: 'Medication', id: 'm', code: { coding: [{ system: 's', code: '9' }] } } },
    { resource: { resourceType: 'MedicationRequest', subject: { reference: 'Patient/p1' }, medicationReference: { reference: 'urn:uuid:med' } } },
    { resource: { resourceType: 'Observation', id: 'x' } },
  ];
  const { resources, skipped } = normalise({ resourceType: 'Bundle', entry });
  assert.deepEqual(resources.slice(1).map((r) => r.subject.reference), Array(4).fill('Patient/p1'));
  assert.equal(resources.at(-1).medicationCodeableConcept.coding[0].code, '9');
  assert.match(resources.at(-1).id, /^[0-9a-f]{32}$/);
  assert.deepEqual(skipped, { Organization: 1, Medication: 1, 'Observation without a patient': 1 });
});

test('a list or a single resource works; a repeat replaces the earlier one', () => {
  const patient = { resourceType: 'Patient', id: 'p' };
  assert.equal(normalise([patient, { ...patient, gender: 'female' }]).resources[0].gender, 'female');
  assert.equal(normalise(patient).resources.length, 1);
  assert.equal(normalise({ hello: 1 }).resources.length, 0);
});
