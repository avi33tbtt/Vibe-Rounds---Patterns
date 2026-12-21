const { test } = require('node:test');
const assert = require('node:assert/strict');
const { comorbiditiesOf, matchPatients, remainingIds } = require('./select.js');

const e = (code, group) => ({ system: 's', code, ...(group && { group }) });
// p1: A B dx1; p2: A dx1 dx2; p3: B finding1; p4: A B dx2 (A twice); p5: nothing relevant.
const byPatient = new Map([
  ['p1', [e('A'), e('B'), e('dx1', 'diagnosis')]],
  ['p2', [e('A'), e('dx1', 'diagnosis'), e('dx2', 'diagnosis')]],
  ['p3', [e('B'), e('f1', 'finding')]],
  ['p4', [e('A'), e('A'), e('B'), e('dx2', 'diagnosis')]],
  ['p5', [e('Z')]],
]);

test('both needs every ticked element, any needs one, and one element makes them agree', () => {
  assert.deepEqual(matchPatients(byPatient, [e('A'), e('B')], 'both'), ['p1', 'p4']);
  assert.deepEqual(matchPatients(byPatient, [e('A'), e('B')], 'any'), ['p1', 'p2', 'p3', 'p4']);
  assert.deepEqual(matchPatients(byPatient, [e('A')], 'both'), matchPatients(byPatient, [e('A')], 'any'));
  assert.deepEqual(matchPatients(byPatient, [e('A'), e('A')], 'both'), ['p1', 'p2', 'p4']);
});

test('no ticked element gives no ids, and an unknown mode is refused', () => {
  assert.deepEqual(matchPatients(byPatient, [], 'both'), []);
  assert.throws(() => matchPatients(byPatient, [e('A')], 'either'), /both or any/);
});

test('comorbidities count each patient once, leave out ticked elements, and sort by group then size', () => {
  const found = comorbiditiesOf(byPatient, ['p1', 'p2', 'p4'], [e('A'), e('dx1')]);
  assert.deepEqual(found, [{ system: 's', code: 'dx2', group: 'diagnosis', patients: 2 }]);
  const wide = comorbiditiesOf(byPatient, ['p1', 'p2', 'p3', 'p4'], [e('A')]);
  assert.deepEqual(wide.map((c) => [c.group, c.code, c.patients]),
    [['diagnosis', 'dx1', 2], ['diagnosis', 'dx2', 2], ['finding', 'f1', 1]]);
});

test('unticking a comorbidity drops its patients; nothing unticked keeps everyone', () => {
  const ids = ['p1', 'p2', 'p4'];
  assert.deepEqual(remainingIds(byPatient, ids, []), ids);
  assert.deepEqual(remainingIds(byPatient, ids, [e('dx2')]), ['p1']);
  assert.deepEqual(remainingIds(byPatient, ids, [e('dx1'), e('dx2')]), []);
  assert.deepEqual(remainingIds(byPatient, ['p1', 'nobody'], [e('dx2')]), ['p1', 'nobody']);
});
