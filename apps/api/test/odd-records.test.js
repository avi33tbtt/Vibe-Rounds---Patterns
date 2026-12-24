const { test } = require('node:test');
const assert = require('node:assert/strict');
const { oddRecords } = require('../src/odd-records.js');

test('an unusual record is listed with its reason, small counts hidden and no score', () => {
  const sets = new Map([...Array(100)].map((_, i) => [`p${i}`, i % 2 ? ['a', 'b'] : ['c', 'd']]));
  sets.set('odd', ['a', 'c']);
  const { records, compared } = oddRecords(sets, new Map([...'abcd'].map((c) => [c, c.toUpperCase()])));
  assert.equal(compared, 101);
  assert.equal(records[0].patient, 'odd');
  assert.deepEqual([records[0].pair, records[0].seen], [['A', 'C'], '<5']);
  assert.ok(!('score' in records[0]));
});
