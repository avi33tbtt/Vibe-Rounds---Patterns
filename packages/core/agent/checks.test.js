const { test } = require('node:test');
const assert = require('node:assert/strict');
const { checksOf, rank, tried } = require('./checks.js');

const overview = (patients, female, median) => ({
  patients, coverage: [], steps: [{ operation: 'overview', patients, age: { median }, sex: [{ name: 'female', patients: female }] }],
});
const element = (patients, share) => ({
  runs: [{ patients, coverage: [{ name: 'No record with a date', patients: 30 }],
    steps: [{ operation: 'element', recordedWith: [{ share, baseRate: 0.2 }], treatments: [] }] }],
});
const state = (found, name) => found.checks.find((c) => c.name === name).state;

test('agent checks: each is judged on its own, and nothing is added into a score', () => {
  const found = checksOf(element(100, 0.5));
  assert.deepEqual(found.checks.map((c) => c.state), ['met', 'met', 'not checked', 'not checked', 'not met']);
  assert.equal(state(checksOf(element(10, 0.25)), 'Denominator'), 'not met');
  assert.equal(state(checksOf({ runs: [overview(50, 25, 50), overview(50, 26, 52)] }), 'Age and sex'), 'met');
  assert.equal(state(checksOf({ runs: [overview(50, 25, 50), overview(50, 45, 52)] }), 'Age and sex'), 'not met');
  assert.equal(state(checksOf({ runs: [{ patients: '<5', withheld: 'x' }] }), 'Denominator'), 'not met');
});

test('agent ranking and tried count: the stated order, and dead ends and refusals are counted', () => {
  const d = (number, share, status = 'candidate') => ({ run: 1, number, status, result: element(100, share) });
  assert.deepEqual(rank([d(1, 0.25), d(2, 0.9, 'rejected'), d(3, 0.6)]).map((x) => x.number), [3, 1, 2]);
  const step = (number, operation, outcome = 'done', args = {}) => ({ number, operation, outcome, arguments: args });
  assert.deepEqual(tried([step(1, 'inspect'), step(2, 'propose'), step(3, 'element'), step(4, 'labs'),
    step(5, null, 'refused'), step(6, 'save_discovery', 'done', { step: 3 }), step(7, null, 'finished')]),
  { ran: 2, refused: 1, deadEnds: 1 });
});
