const { test } = require('node:test');
const assert = require('node:assert/strict');
const { associationRules } = require('./fpgrowth.js');

const people = (groups) => new Map(groups.flatMap(([n, codes], g) => Array.from({ length: n }, (_, i) => [`${g}.${i}`, codes])));

test('rules carry support, confidence and lift', () => {
  const rules = associationRules(people([[20, ['A', 'B']], [5, ['A']], [5, ['B']], [70, ['C']]]), { least: 5 });
  assert.equal(rules.length, 2);
  const [rule] = rules;
  assert.deepEqual([rule.patients, rule.confidence, rule.base, Math.round(rule.lift * 100)], [20, 0.8, 0.25, 320]);
});

test('a longer rule that adds nothing is dropped, and rare sets are not reported', () => {
  const rules = associationRules(people([[20, ['A', 'B', 'D']], [60, ['C']], [4, ['E', 'F']]]), { least: 5 });
  assert.ok(rules.length > 0 && rules.every((r) => r.when.length === 1));
  assert.ok(!JSON.stringify(rules).includes('E'));
});
