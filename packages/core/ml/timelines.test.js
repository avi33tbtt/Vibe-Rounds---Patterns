const { test } = require('node:test');
const assert = require('node:assert/strict');
const { codeSets, timelines } = require('./timelines.js');

const row = (code, start, timeKind = 'onset') => ({ system: 's', code, start, timeKind });
const byPatient = new Map([
  ['p1', [row('B', '2020-02-01'), row('A', '2020-01-01T10:00:00Z'), row('A', '2019-01-01', 'recorded'),
    row('C', '2020-02-01'), row('B', '2020-03-01'), row('D', '2020')]],
  ['p2', [row('A', null)]],
]);

test('timelines keep one time kind and count what they leave out', () => {
  const { timelines: found, leftOut } = timelines(byPatient, 'onset');
  assert.deepEqual([...found], [['p1', [{ day: '2020-01-01', codes: ['s|A'] }, { day: '2020-02-01', codes: ['s|B', 's|C'] }]]]);
  assert.deepEqual(leftOut, { patients: 1, codes: 1 });
});

test('code sets ignore time', () => {
  assert.deepEqual([...codeSets(byPatient)], [['p1', ['s|A', 's|B', 's|C', 's|D']], ['p2', ['s|A']]]);
});
