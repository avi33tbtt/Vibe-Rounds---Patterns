const { test } = require('node:test');
const assert = require('node:assert/strict');
const { planOperation, REGISTRY } = require('./operations.js');
const { OPERATIONS } = require('./step.js');

const known = [{ system: 's', code: '1' }, { system: 's', code: '2' }];
const [one, two] = known;
const plan = (operation, args = {}) => planOperation({ operation, arguments: args }, known);

test('agent operations: every listed one is planned from checked arguments only', () => {
  assert.deepEqual(Object.keys(REGISTRY).sort(), [...OPERATIONS].sort());
  assert.deepEqual(plan('population').runs[0].template.steps.map((s) => s.op), ['overview', 'burden']);
  const [made] = plan('cohort', { include: [one], exclude: [two], age: { min: 40 } }).runs;
  assert.deepEqual([made.template.cohort.include, made.template.cohort.exclude, made.elements], [['e1'], ['e2'], { e1: one, e2: two }]);
  const [withIt, without] = plan('compare', { element: one }).runs;
  assert.deepEqual([withIt.template.cohort.include, without.template.cohort.exclude], [['e1'], ['e1']]);
  const [element] = plan('element', { element: two }).runs;
  assert.deepEqual([element.template.cohort.include, element.template.steps], [[], [{ op: 'element', slot: 'e1' }]]);
  assert.equal(plan('sequences', { windowDays: 30 }).runs[0].template.parameters.windowDays, 30);
  assert.deepEqual(plan('labs', { element: one }).runs[0].elements, { e1: one });
  assert.deepEqual(plan('elements', { kind: 'treatment' }).list, { kind: 'treatment' });
  assert.equal(plan('save_discovery', { question: 'q', step: 1, note: 'n' }).save.step, 1);
});

test('agent operations: unknown fields, elements and values are refused', () => {
  for (const [operation, args] of [
    ['sql', {}], ['toString', {}], ['population', { sql: 'x' }], ['element', { element: { system: 's', code: '9' } }],
    ['element', { element: { ...one, patient: 'p1' } }], ['cohort', { include: 'all' }], ['cohort', { patients: ['p1'] }],
    ['cohort', { include: [one], exclude: [one] }], ['cohort', { age: { min: -1 } }], ['sequences', { windowDays: 0 }],
    ['compare', {}], ['elements', { kind: 'x; DROP' }], ['save_discovery', { question: 'q', step: 0, note: 'n' }],
  ]) assert.ok(plan(operation, args).refused, `${operation} ${JSON.stringify(args)}`);
});
