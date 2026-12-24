const { test } = require('node:test');
const assert = require('node:assert/strict');
const { labChecks } = require('./checks-lab.js');

test('each planted lab data check is found once', () => {
  const p = (code, start, value, unit = 'u', copies = 1) => ({ system: 's', code, start, value, unit, copies });
  const got = labChecks([p('a', '2020-01-01', 1), p('a', '2020-01-01', 2), p('b', '2020-01-01', 1), p('b', '2020-02-01', 1, 'v'),
    p('c', '2020-01-01', 100), p('d', '2020-01-01', 1, 'u', 2)], new Map([['s|c|u', { q1: 1, q3: 2, n: 20 }]]));
  assert.deepEqual(got.map((c) => [c.code, c.rule.split(' ')[0]]), [['a', 'Same'], ['b', 'More'], ['c', 'Value'], ['d', 'Duplicate']]);
  assert.deepEqual(labChecks([p('c', '2020-01-01', 100)], new Map([['s|c|u', { q1: 1, q3: 2, n: 19 }]])), []);
});
