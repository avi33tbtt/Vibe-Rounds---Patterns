const { test } = require('node:test');
const assert = require('node:assert/strict');
const { startSimilar, addSimilar } = require('./similar.js');

const rows = (...codes) => codes.map((code) => ({ system: 's', code }));

test('similar patients are ranked by Jaccard overlap across slices, without the patient itself', () => {
  const state = startSimilar();
  const mine = ['s|A', 's|B'];
  addSimilar(state, new Map([['me', rows('A', 'B')], ['half', rows('A')], ['none', rows('Z')]]), mine, 'me');
  addSimilar(state, new Map([['same', rows('A', 'B', 'B')], ['empty', []]]), mine, 'me');
  assert.equal(state.compared, 3);
  assert.deepEqual(state.best.map((p) => [p.patient, p.overlap, p.shared.length]), [['same', 1, 2], ['half', 0.5, 1]]);
  const many = new Map(Array.from({ length: 15 }, (_, i) => [`p${i}`, rows('A')]));
  assert.equal(addSimilar(startSimilar(), many, mine, 'me').best.length, 10);
});
