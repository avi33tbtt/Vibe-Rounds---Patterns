const { test } = require('node:test');
const assert = require('node:assert/strict');
const { parseConcepts } = require('../src/load-terminology.js');

test('the file is checked: shape, empty values, repeats', () => {
  const row = { system: 's', code: '1', display: 'Placeholder' };
  assert.deepEqual(parseConcepts(JSON.stringify([row])), [row]);
  assert.throws(() => parseConcepts('{}'), /non-empty list/);
  assert.throws(() => parseConcepts(JSON.stringify([{ ...row, code: 1 }])), /Row 1/);
  assert.throws(() => parseConcepts(JSON.stringify([row, row])), /Row 2: repeats/);
});
