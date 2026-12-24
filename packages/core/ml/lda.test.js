const { test } = require('node:test');
const assert = require('node:assert/strict');
const { lda } = require('./lda.js');

const sets = new Map([...Array(60)].map((_, i) => [`p${String(i).padStart(2, '0')}`,
  [['a', 'b', 'c', 'd'], ['e', 'f', 'g', 'h']][i % 2].filter((_, j) => j !== i % 7)]));

test('two planted code sets come out as two topics, the same way each time', () => {
  const found = lda(sets, { topics: 2 });
  assert.deepEqual(found.groups.map((g) => g.length), [30, 30]);
  assert.deepEqual(found.topics.map((t) => t.top.map((c) => c.code).sort().join('')).sort(), ['abcd', 'efgh']);
  assert.deepEqual(lda(sets, { topics: 2 }), found);
});

test('a patient with no codes is in no topic', () => {
  assert.deepEqual(lda(new Map([['x', []]]), { topics: 2 }), { topics: [], groups: [], sampled: false });
});
