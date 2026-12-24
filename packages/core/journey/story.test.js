const { test } = require('node:test');
const assert = require('node:assert/strict');
const { checkSection, promptFor, storyPayload } = require('./story.js');

const events = [{ name: 'Type 2 diabetes', class: 'clinical condition' }, { name: 'Metformin 500 MG', class: 'other finding' }];
const item = (text, refs = [1]) => ({ text, refs });
const frame = (problem) => JSON.stringify({ problems: [problem], phases: [], noise: [] });

test('a section reply is taken only with known refs and no made-up numbers or dates', () => {
  assert.ok(checkSection('frame', frame(item('Type 2 diabetes is followed.')), events));
  assert.ok(checkSection('frame', frame(item('Metformin 500 MG is recorded.', [2])), events));
  for (const bad of [item('Unknown ref.', [9]), item('No refs.', []), item('HbA was 9 then.'), item('Seen 2020-01-01.')]) {
    assert.equal(checkSection('frame', frame(bad), events), null, bad.text);
  }
  const dx = (ref) => JSON.stringify({ diagnoses: [{ ref, state: 'ongoing', text: 'Recorded.', refs: [1] }] });
  assert.ok(checkSection('diagnoses', dx(1), events));
  assert.equal(checkSection('diagnoses', dx(2), events), null);
});

test('the payload holds kind and no patient or record id', () => {
  const element = { system: 's', code: '1', meaning: 'Drug', class: 'other finding', kind: 'treatment' };
  const { payload } = storyPayload({ elements: [element], points: [{ system: 's', code: '1', patient_id: 'SECRET',
    resource_type: 'MedicationRequest', time_start: '2020-05-05', content: {} }] });
  assert.equal(payload.events[0].kind, 'treatment');
  assert.doesNotMatch(JSON.stringify(payload), /SECRET|2020/);
  assert.match(promptFor('frame', true), /refused/);
});
