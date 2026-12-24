const { test } = require('node:test');
const assert = require('node:assert/strict');
const { fingerprintOf, alignTo, pairsOf } = require('./compare.js');

const journey = (dx, start) => ({
  events: [{ ref: 1, system: 's', code: dx, meaning: dx, date: start }, { ref: 2, system: 's', code: 'rx', meaning: 'rx', date: '2020-03-01' },
    { ref: 3, system: 's', code: 'lab', meaning: 'lab', date: '2020-03-02' }],
  sections: { diagnoses: { diagnoses: [{ ref: 1 }] }, medicines: { medicines: [{ ref: 2 }] }, labs: { labs: [{ ref: 3 }] },
    decisions: { decisions: [{ kind: 'start', refs: [2] }] },
    links: [{ from: 's|rx', to: `s|${dx}`, source: 'suggested by a model' }] },
});

test('alike journeys rank closest, align at a diagnosis and keep units apart', () => {
  const results = [{ key: 's|lab', date: '2020-01-01', value: 1, unit: 'a' }, { key: 's|lab', date: '2020-02-01', value: 2, unit: 'a' },
    { key: 's|lab', date: '2020-03-01', value: 9, unit: 'b' }];
  const prints = [['p1', 'dx', '2020-02-01'], ['p2', 'other', '2020-01-01'], ['p3', 'dx', '2020-01-20']]
    .map(([patient, dx, start]) => fingerprintOf({ patient, journey: journey(dx, start), results, first: '2020-01-01' }));
  assert.deepEqual([pairsOf(prints)[0].a, pairsOf(prints)[0].b, pairsOf(prints)[0].score], ['p1', 'p3', 1]);
  assert.deepEqual(prints[0].labs[0].series.map((s) => [s.unit, s.trend]), [['a', 'up'], ['b', null]]);
  const { aligned, notAligned } = alignTo(prints, 'diagnosis:s|dx');
  assert.deepEqual(notAligned, ['p2']);
  assert.deepEqual(aligned.map((a) => a.items.find((i) => i.type === 'treatment').day), [29, 41]);
  assert.equal(alignTo(prints).aligned[0].items[0].day, 31);
  assert.ok(!prints[0].items.some((i) => i.type === 'link'));
  const withModel = fingerprintOf({ patient: 'p', journey: journey('dx', null), modelLinks: true });
  assert.ok(withModel.items.some((i) => i.type === 'link'));
});
