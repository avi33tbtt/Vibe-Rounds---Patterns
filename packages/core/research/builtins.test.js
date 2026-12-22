const { test } = require('node:test');
const assert = require('node:assert/strict');
const { BUILT_IN } = require('./builtins.js');
const { cleanTemplate } = require('./template.js');

test('every built-in template passes the validator, with its own id and its limits', () => {
  for (const t of BUILT_IN) assert.ok(cleanTemplate(t).limits.length >= 2, t.id);
  assert.equal(new Set(BUILT_IN.map((t) => t.id)).size, BUILT_IN.length);
});
