const { test } = require('node:test');
const assert = require('node:assert/strict');
const { normalise } = require('../../../packages/core/import/normalise.js');
const { demoBundle } = require('../../../packages/core/fixture/demo.js');

test('the demo bundle is valid and within the upload limits', () => {
  const bundle = demoBundle();
  const { resources, skipped } = normalise(bundle);
  assert.deepEqual([resources.length, skipped], [bundle.entry.length, {}]);
  assert.ok(bundle.entry.length <= 5000);
});
