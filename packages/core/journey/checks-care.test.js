const { test } = require('node:test');
const assert = require('node:assert/strict');
const { careChecks, pairOf } = require('./checks-care.js');

const p = (code, kind, start, more = {}) => ({ system: 's', code, kind, class: 'other finding', start, ...more });
const dx = (code, start) => p(code, 'not set', start, { class: 'clinical condition' });
const rules = (points, held) => careChecks(points, held).map((c) => `${c.code} ${c.rule}`);

test('each planted care and rare check is found once', () => {
  assert.deepEqual(rules([p('lab', 'investigation', '2020-01-01', { flag: 'H' }), dx('d', '2021-01-01'),
    p('rx', 'treatment', '2019-01-01', { end: '2019-03-01' }), p('rx', 'treatment', '2019-02-01')]), [
    'lab A flagged result with no later repeat in the data', 'd A diagnosis with no treatment or monitoring recorded',
    'rx The same medicine in overlapping records', 'rx A treatment with no diagnosis recorded before it']);
  const held = new Map([['s|d', 10], ['s|rx', 10], ['s|x', 2], [pairOf('s|d', 's|rx'), 3]]);
  const got = rules([dx('d', '2020-01-01'), p('rx', 'treatment', '2020-02-01'), p('x', 'not set', '2020-01-01')], held);
  assert.deepEqual(got, ['x An element held by fewer than 5 patients of the batch', 'd A pair held by fewer than 5 patients of the batch']);
});
