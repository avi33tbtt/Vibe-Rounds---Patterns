const { test } = require('node:test');
const assert = require('node:assert/strict');
const { validateBundle } = require('../../../packages/core/import/validate.js');
const { demoBundle } = require('../../../packages/core/fixture/demo.js');

test('the demo bundle is valid and within the upload limits', () => {
  const bundle = demoBundle();
  assert.deepEqual(validateBundle(bundle), []);
  assert.ok(bundle.entry.length <= 5000);
});
