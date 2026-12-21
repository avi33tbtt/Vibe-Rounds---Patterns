const { test } = require('node:test');
const assert = require('node:assert/strict');
const { loadFixture } = require('./load.js');
const { patient } = require('./syn001.js');

test('the fixture loads; a repeated id or a missing patient is refused', () => {
  assert.equal(loadFixture().length, 246); // 245 records and the patient
  const bundle = (...resources) => ({ resourceType: 'Bundle', entry: resources.map((resource) => ({ resource })) });
  assert.throws(() => loadFixture(bundle(patient, patient)), /share the id/);
  assert.throws(() => loadFixture(bundle({ resourceType: 'Condition', id: 'x' })), /no patient/);
});
