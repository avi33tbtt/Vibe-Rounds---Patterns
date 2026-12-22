const { test } = require('node:test');
const assert = require('node:assert/strict');
const { startDiscovery, addPatient, endLevel, chainsOf, MOST_LENGTH } = require('./discover.js');

test('frequent chains: ordered within the window, small ones left out, near-equal counts hidden (ND-2)', () => {
  // 20 go a, b, c; 2 go a then b only; 10 have c long before a; 3 go d then e.
  const patients = [
    ...Array(20).fill({ a: ['2020-01-01'], b: ['2020-02-01'], c: ['2020-03-01'] }),
    ...Array(2).fill({ a: ['2020-01-01'], b: ['2020-02-01'] }),
    ...Array(10).fill({ c: ['2018-01-01'], a: ['2020-01-01'] }),
    ...Array(3).fill({ d: ['2020-01-01'], e: ['2020-02-01'] }),
  ];
  const state = startDiscovery();
  for (let length = 1; length <= MOST_LENGTH; length += 1) {
    for (const records of patients) addPatient(state, records, { windowDays: 90 });
    endLevel(state);
  }
  assert.deepEqual(chainsOf(state).map((c) => [c.keys.join(''), c.patients]), [
    ['ab', 22], ['ac', 20], ['bc', null], ['abc', null], // 22 - 20 = 2 would show, for both
  ]);
});
