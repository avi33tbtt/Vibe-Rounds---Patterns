const { test } = require('node:test');
const assert = require('node:assert/strict');
const { plantedBundle } = require('./planted.js');

// patient id -> { old, codes: Map(code -> day) }
function read({ entry }) {
  const people = new Map();
  for (const { resource: r } of entry) {
    if (r.resourceType === 'Patient') people.set(r.id, { old: r.birthDate < '1956', codes: new Map() });
    else people.get(r.subject.reference.slice(8)).codes.set(r.code.coding[0].code, r.onsetDateTime);
  }
  return [...people.values()];
}
const share = (list, test) => list.filter(test).length / list.length;
// Share with y among those with x, less the share among those without.
const gap = (list, x, y) => share(list.filter((p) => p.codes.has(x)), (p) => p.codes.has(y))
  - share(list.filter((p) => !p.codes.has(x)), (p) => p.codes.has(y));

test('the planted cohort repeats by seed', () => {
  assert.deepEqual(plantedBundle(50, 7), plantedBundle(50, 7));
  assert.notDeepEqual(plantedBundle(50, 7), plantedBundle(50, 8));
});

test('planted, null and confounded links are what they claim', () => {
  const people = read(plantedBundle(4000, 1));
  const both = people.filter((p) => p.codes.has('A') && p.codes.has('B'));
  assert.ok(gap(people, 'A', 'B') > 0.35);
  assert.ok(share(both, (p) => p.codes.get('A') < p.codes.get('B')) > 0.8);
  assert.ok(gap(people, 'C', 'D') > 0.35);
  assert.ok(Math.abs(gap(people, 'E', 'F')) < 0.05);
  assert.ok(gap(people, 'G', 'H') > 0.15);
  for (const old of [true, false]) assert.ok(Math.abs(gap(people.filter((p) => p.old === old), 'G', 'H')) < 0.07);
});
