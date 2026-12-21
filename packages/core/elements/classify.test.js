const { test } = require('node:test');
const assert = require('node:assert/strict');
const { classify } = require('./classify.js');

test('social and workflow entries are not conditions; unmatched is never a treatment', () => {
  const s = 'http://snomed.info/sct';
  assert.equal(classify(s, '59621000').class, 'clinical condition');
  assert.equal(classify(s, '266948004').class, 'social determinant');
  assert.equal(classify(s, '314529007').class, 'clinical workflow');
  assert.deepEqual(classify(s, '000'), { class: 'other finding', kind: 'not set' });
  assert.deepEqual(classify('other-system', '59621000'), { class: 'other finding', kind: 'not set' });
});
