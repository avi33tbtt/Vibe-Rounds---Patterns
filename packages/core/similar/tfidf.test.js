const { test } = require('node:test');
const assert = require('node:assert/strict');
const { weightedMatches } = require('./tfidf.js');

test('a shared rare code ranks above a shared common one, and the parts add up to the score', () => {
  const sets = new Map([['me', ['common', 'rare']], ['a', ['common', 'x']], ['b', ['rare', 'x']],
    ['c', ['common']], ['d', ['common']], ['e', ['y']]]);
  const found = weightedMatches(sets, 'me');
  const score = (id) => found.find((f) => f.patient === id).score;
  assert.ok(score('b') > score('a')); // the same size, but b shares the rarer code
  assert.ok(!found.some((f) => f.patient === 'e'));
  for (const f of found) assert.ok(Math.abs(f.parts.reduce((n, p) => n + p.part, 0) - f.score) < 1e-12);
  assert.ok(Math.abs(weightedMatches(new Map([['me', ['a', 'b']], ['same', ['a', 'b']]]), 'me')[0].score - 1) < 1e-12);
});
