const { test } = require('node:test');
const assert = require('node:assert/strict');
const { startStrata, addStrata, finishStrata } = require('./strata.js');

const A = { system: 's', code: 'A' };
const B = { system: 's', code: 'B' };
// Each group: [patients, sex, has A, has B].
const run = (groups) => {
  const byPatient = new Map();
  const people = new Map();
  groups.forEach(([n, sex, a, b], g) => {
    for (let i = 0; i < n; i += 1) {
      const codes = [a && 'A', b && 'B', 'C'].filter(Boolean);
      byPatient.set(`${g}-${i}`, codes.map((code) => ({ system: 's', code, start: '2020-03-01' })));
      people.set(`${g}-${i}`, { sex, birth: '1970-06-01' });
    }
  });
  return finishStrata(addStrata(startStrata(), byPatient, people, A, B)).rows;
};
const group = (sex) => [[10, sex, true, true], [10, sex, true, false], [5, sex, false, true], [15, sex, false, false]];

test('strata give crude, sex and age risk differences with a Newcombe interval', () => {
  const rows = run([...group('female'), ...group('male')]);
  assert.deepEqual(rows.map((r) => [r.dimension, r.name]),
    [['all', 'Everyone'], ['sex', 'female'], ['sex', 'male'], ['age', '40 to 64']]);
  const [all] = rows;
  assert.deepEqual([all.result.withFirst, all.result.without, all.result.difference],
    [{ patients: 40, both: 20 }, { patients: 40, both: 10 }, 0.25]);
  // 20/40 against 10/40: Newcombe interval about 0.040 to 0.434.
  assert.ok(Math.abs(all.result.low - 0.04) < 0.005 && Math.abs(all.result.high - 0.434) < 0.005);
});

test('one small stratum hides another too, so it cannot be worked out by subtraction', () => {
  const rows = run([...group('female'), ...group('male'), [6, 'other', true, true]]);
  const hidden = rows.filter((r) => r.dimension === 'sex' && !r.result).map((r) => r.name);
  assert.equal(hidden.length, 2);
  assert.ok(hidden.includes('other or unknown'));
  assert.ok(run([[10, 'female', true, true]]).every((r) => r.result === null));
});

test('record density groups are made, and a group unlike everyone is marked unusual', () => {
  const byPatient = new Map();
  const people = new Map();
  // [patients, records, has A, has B]: no difference among the 120, a full one among the 40 heaviest.
  [[60, 1, true, true], [20, 1, true, false], [20, 1, false, true], [60, 1, false, false],
    [20, 9, true, true], [20, 9, false, false]].forEach(([n, records, a, b], g) => {
    for (let i = 0; i < n; i += 1) {
      byPatient.set(`${g}-${i}`, [a && 'A', b && 'B', 'C'].filter(Boolean).map((code) => ({ system: 's', code })));
      people.set(`${g}-${i}`, { records });
    }
  });
  const { rows } = finishStrata(addStrata(startStrata(), byPatient, people, A, B));
  const density = rows.filter((r) => r.dimension === 'records');
  assert.deepEqual(density.map((r) => [r.name, r.result.withFirst.patients, r.unusual]),
    [['heaviest users', 20, true], ['others', 80, false]]);
  assert.equal(rows[0].unusual, false);
});

test('small strata are given and marked only when asked shown, and a side under 20 stays empty (ND-57)', () => {
  const state = startStrata();
  state.all.Everyone = [18, 2, 5, 15];
  state.sex = { female: [1, 1, 0, 1], male: [17, 1, 5, 14] };
  assert.equal(finishStrata(state).rows[0].result, null);
  const open = finishStrata(state, true);
  const [all, female, male] = open.rows;
  assert.deepEqual([open.open, all.result.withFirst, all.small], [true, { patients: 20, both: 18 }, true]);
  assert.deepEqual([female.result, female.small, male.small], [null, true, true]);
});
