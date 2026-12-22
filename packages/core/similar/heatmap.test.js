const { test } = require('node:test');
const assert = require('node:assert/strict');
const { heatmapOf, COLUMNS } = require('./heatmap.js');

const thing = (code) => ({ system: 's', code, group: 'diagnosis' });
const member = (id, ...codes) => ({ id, found: codes.map(thing), treatments: [] });

test('patients with the same pattern stand together, and columns are limited', () => {
  const map = heatmapOf([member('p1', 'b'), member('p2', 'a', 'b'), member('p3'), member('p4', 'b')],
    [thing('a'), thing('b')]);
  assert.deepEqual(map.patients, [
    { id: 'p2', has: [0, 1] }, { id: 'p1', has: [1] }, { id: 'p4', has: [1] }, { id: 'p3', has: [] },
  ]);
  const many = Array.from({ length: COLUMNS + 5 }, (_, i) => thing(`c${i}`));
  assert.equal(heatmapOf([], many).elements.length, COLUMNS);
});
