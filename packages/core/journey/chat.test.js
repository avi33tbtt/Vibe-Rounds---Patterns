const { test } = require('node:test');
const assert = require('node:assert/strict');
const { checkTyped, checkAnswer, chatPayload, comparePayload } = require('./chat.js');

test('typed ids and dates are refused, and so are long histories', () => {
  assert.equal(checkTyped({ question: ' What changed? ' }, ['SYN-001']).question, 'What changed?');
  for (const question of ['about syn-001', 'on 2020-03-01?', 'on 3/4/2020?', 'after March 2020?', '']) {
    assert.ok(checkTyped({ question }, ['SYN-001']).error, question);
  }
  const turn = { question: 'q', reply: 'r' };
  assert.ok(checkTyped({ question: 'q', history: Array(7).fill(turn) }, []).error);
  assert.ok(checkTyped({ question: 'q', history: [{ question: 'q', reply: 'seen 2020-01-01' }] }, []).error);
});

test('a reply cites sent events and writes no numbers; only cited events are sent', () => {
  const plan = { payload: { events: [{ ref: 1, name: 'a' }, { ref: 2, name: 'b' }] } };
  const sent = chatPayload({ plan, sections: { frame: { problems: [{ text: 't', refs: [2] }] }, links: [] } });
  assert.deepEqual(sent.events, [{ ref: 2, name: 'b' }]);
  assert.equal(sent.journey.links, undefined);
  const reply = (refs, text = 'Recorded.') => JSON.stringify({ answer: [{ text, refs }] });
  assert.equal(checkAnswer(reply([2]), sent.events).length, 1);
  assert.equal(checkAnswer(reply([1]), sent.events), null);
  assert.equal(checkAnswer(reply([2], 'Seen 4 times.'), sent.events), null);
  assert.deepEqual(checkAnswer('{"answer": []}', sent.events), []);
});

test('compared patients are sent as P1 and P2, with refs that do not collide', () => {
  const context = (patient) => ({ patient, sent: [{ ref: 1 }, { ref: 2 }], events: [{ ref: 2, name: 'b' }],
    journey: { medicines: { medicines: [{ ref: 2, forRefs: [1], text: 't' }] } } });
  const got = comparePayload([context('SYN-001'), context('SYN-002')]);
  assert.deepEqual(got.events.map((e) => [e.ref, e.patient]), [[2, 'P1'], [4, 'P2']]);
  assert.deepEqual(got.patients[1].journey.medicines.medicines[0], { ref: 4, forRefs: [3], text: 't' });
  assert.equal(got.sent[3].patient, 'SYN-002');
  assert.doesNotMatch(JSON.stringify([got.patients, got.events]), /SYN/);
});
