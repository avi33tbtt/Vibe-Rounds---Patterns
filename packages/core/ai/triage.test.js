const { test } = require('node:test');
const assert = require('node:assert/strict');
const { triagePayload, checkTriage } = require('./triage.js');

const element = { system: 's', code: '1', meaning: 'SYN-SECRET' };
const link = { system: 's', code: '2', meaning: 'SYN-SECRET', patients: 30, both: 12, share: 0.6, baseRate: 0.3 };

test('only names from the given list, codes and masked counts are built', () => {
  const sent = triagePayload({ element, links: [link], names: new Map([['s|2', 'Loaded name']]) });
  assert.equal(sent.links[0].name, 'Loaded name');
  assert.equal(sent.element.name, null);
  assert.ok(!JSON.stringify(sent).includes('SYN-SECRET'));
  assert.throws(() => triagePayload({ element, links: [{ ...link, both: 3 }], names: new Map() }));
  assert.throws(() => triagePayload({ element, links: [{ ...link, code: 'a b' }], names: new Map() }));
});

test('a reply is taken only when every link has one allowed label and a reason', () => {
  const row = (id, label = 'expected') => ({ id, label, reason: 'why' });
  const reply = (links) => JSON.stringify({ links });
  assert.deepEqual(checkTriage(reply([row(2, 'worth a look'), row(1)]), 2).map((r) => r.label), ['expected', 'worth a look']);
  for (const bad of ['no', reply([row(1)]), reply([row(1), row(1)]), reply([row(1), row(3)]), reply([row(1), row(2, 'confirmed')]),
    reply([row(1), { ...row(2), hide: true }])]) assert.equal(checkTriage(bad, 2), null);
});
