const { test } = require('node:test');
const assert = require('node:assert/strict');
const { warningsFor } = require('./warnings.js');

test('broad, bundle and unnamed codes are warned about; specific names are not (R10)', () => {
  assert.deepEqual(warningsFor({ a: 'Essential hypertension', b: 'Lisinopril 10 MG Oral Tablet' }), []);
  const found = warningsFor({ a: 'Postoperative care', b: null });
  assert.equal(found.length, 2);
  assert.match(found[0], /^A .*broad/);
  assert.match(found[1], /^B has no name/);
});
