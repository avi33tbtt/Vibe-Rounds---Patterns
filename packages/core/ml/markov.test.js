const { test } = require('node:test');
const assert = require('node:assert/strict');
const { transitions } = require('./markov.js');

const step = (day, ...codes) => ({ day, codes });

test('the next step is counted once per patient, with its share', () => {
  const { from, links } = transitions(new Map([
    ['p1', [step('2020-01-01', 'a'), step('2020-02-01', 'b'), step('2020-03-01', 'c')]],
    ['p2', [step('2020-01-01', 'a'), step('2020-02-01', 'c')]],
    ['p3', [step('2020-01-01', 'a', 'b')]],
  ]));
  assert.equal(from.get('a'), 2);
  assert.deepEqual(links.find((l) => l.from === 'a' && l.to === 'b'), { from: 'a', to: 'b', patients: 1, share: 0.5 });
  assert.ok(!links.some((l) => l.from === 'a' && l.to === 'a'));
  assert.equal(links.length, 3);
});
