const { test } = require('node:test');
const assert = require('node:assert/strict');
const { linksOfJourney } = require('./links.js');
const { checkSection } = require('./story.js');

const sent = [{ system: 's', code: 'dx', date: '2020-01-01' }, { system: 's', code: 'rx', date: '2020-02-01' }];
const events = [{ name: 'Dx', class: 'clinical condition', kind: 'not set' }, { name: 'Rx', class: 'other finding', kind: 'treatment' }];

test('medicine replies are checked, and each link keeps its own source', () => {
  const reply = { medicines: [{ ref: 2, forRefs: [1], text: 'Rx is recorded.' }] };
  assert.ok(checkSection('medicines', JSON.stringify(reply), events));
  assert.equal(checkSection('labs', JSON.stringify({ labs: reply.medicines }), events), null);
  assert.equal(checkSection('medicines', JSON.stringify({ medicines: [{ ref: 2, forRefs: [2], text: 'x' }] }), events), null);
  const links = linksOfJourney({ sent, reasons: [{ from: sent[1], to: sent[0] }],
    sections: { ...reply, diagnoses: { diagnoses: [{ ref: 1 }] }, medicines: reply } });
  assert.deepEqual(links.map((l) => l.source), ['recorded in the file', 'suggested by a model', 'by date']);
  assert.ok(links.every((l) => l.from === 's|rx' && l.to === 's|dx'));
});
