const { test } = require('node:test');
const assert = require('node:assert/strict');
const { buildFixture } = require('../fixture/syn001.js');
const { validateBundle } = require('./validate.js');

test('the fixture passes; bad entries are named by position', () => {
  assert.deepEqual(validateBundle(buildFixture()), []);
  assert.deepEqual(validateBundle({ resourceType: 'Patient' }), ['Not a Bundle with entries']);
  const patient = { resource: { resourceType: 'Patient', id: 'p' } };
  const entry = [patient, patient, { resource: { resourceType: 'Device', id: 'd' } },
    { resource: { resourceType: 'Condition', id: 'c' } }, { resource: { resourceType: 'Condition' } }, null];
  assert.deepEqual(validateBundle({ resourceType: 'Bundle', entry }).map((p) => p.split(':')[0]),
    ['Entry 2', 'Entry 3', 'Entry 4', 'Entry 5', 'Entry 6']);
});
