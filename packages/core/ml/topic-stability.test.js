const { test } = require('node:test');
const assert = require('node:assert/strict');
const { random } = require('./random.js');
const { topicStability } = require('./topic-stability.js');

const make = (codesOf) => new Map([...Array(80)].map((_, i) => [`p${String(i).padStart(2, '0')}`, codesOf(i)]));

test('planted topics are stable and noise is not', () => {
  const planted = topicStability(make((i) => [['a', 'b', 'c', 'd'], ['e', 'f', 'g', 'h']][i % 2]), { topics: 2 });
  assert.ok(planted.stability.every((s) => s.stable));
  const next = random(7);
  const noise = topicStability(make(() => [...'abcdefghijklmnop'].filter(() => next() < 0.25)), { topics: 4 });
  assert.ok(noise.stability.some((s) => !s.stable));
});
