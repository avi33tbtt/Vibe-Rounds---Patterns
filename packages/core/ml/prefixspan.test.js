const { test } = require('node:test');
const assert = require('node:assert/strict');
const { prefixSpan } = require('./prefixspan.js');

const line = (...steps) => steps.map(([day, ...codes]) => ({ day, codes }));
const timelines = new Map([
  ['1', line(['2020-01-01', 'A'], ['2020-02-01', 'B'], ['2020-03-01', 'C'])],
  ['2', line(['2020-01-01', 'A'], ['2020-01-05', 'B'])],
  ['3', line(['2020-01-01', 'A', 'B'])],
  ['4', line(['2020-01-01', 'B'], ['2020-02-01', 'A'])],
]);
const found = (options) => prefixSpan(timelines, options).map((s) => [s.codes.join(''), s.patients]);

test('counts patients per order, never ordering codes of one day', () => {
  assert.deepEqual(found({ least: 1 }), [['AB', 2], ['ABC', 1], ['AC', 1], ['BA', 1], ['BC', 1]]);
});

test('least patients, length and gap limits cut the list', () => {
  assert.deepEqual(found({ least: 2 }), [['AB', 2]]);
  assert.deepEqual(found({ least: 1, maxLength: 2 }).length, 4);
  assert.deepEqual(found({ least: 1, maxGap: 31 }), [['AB', 2], ['ABC', 1], ['BA', 1], ['BC', 1]]);
});
