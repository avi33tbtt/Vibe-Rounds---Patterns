const { test } = require('node:test');
const assert = require('node:assert/strict');
const { startPeriods, addPeriods, periodsOf } = require('./surveillance.js');
const { splitOf } = require('../../../apps/api/src/population-overview.js');

const add = (state, n, years, found) => {
  for (let i = 0; i < n; i++) addPeriods(state, new Set(years), new Set(found), { sex: 'female', ageBand: 'unknown' });
};

test('periods: recorded beside the element, small years left out, unsafe counts hidden', () => {
  const state = startPeriods();
  add(state, 10, ['2020', '2021'], ['2020']);
  add(state, 10, ['2020', '2021'], ['2021']);
  add(state, 3, ['2019'], []);
  const made = periodsOf(state, splitOf);
  assert.deepEqual(made.periods.map((p) => [p.year, p.recorded, p.patients, p.share]),
    [['2020', 20, 10, 0.5], ['2021', 20, 10, 0.5]]);
  assert.equal(made.leftOut, 1);
  assert.deepEqual(made.periods.map((p) => p.change), [null, 0]);
  assert.deepEqual(made.bySex, [{ year: '2020', female: 10 }, { year: '2021', female: 10 }]);

  add(state, 2, ['2022'], ['2022']);
  add(state, 8, ['2022'], []);
  const unsafe = periodsOf(state, splitOf);
  assert.equal(unsafe.periods.find((p) => p.year === '2022').patients, null);
  assert.equal(unsafe.periods.filter((p) => p.patients === null).length, 2);
  assert.equal(unsafe.bySex, null);
});
