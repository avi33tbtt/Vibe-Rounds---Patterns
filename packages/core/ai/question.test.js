const { test } = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const { questionPayload, checkQuestion, KINDS } = require('./question.js');

const element = (code, patients, kind = 'condition') => ({ system: 's', code, patients, kind, meaning: 'SYN-SECRET' });
const elements = [element('1', 40), element('2', 3), element('3', 20, 'investigation'), element('a b', 50)];

test('only loaded names, codes and masked counts are built', () => {
  const { payload, sent } = questionPayload({ elements, names: new Map([['s|1', 'Loaded name']]) });
  assert.deepEqual(payload.elements.map((e) => [e.code, e.name, e.patients]), [['1', 'Loaded name', 40], ['3', null, 20], ['2', null, '<5']]);
  assert.ok(!JSON.stringify(payload).includes('SYN-SECRET'));
  assert.equal(sent.length, 3);
  const none = questionPayload({ elements: elements.slice(0, 2), names: new Map() }).payload;
  assert.ok(none.kinds.every((k) => !k.picks.includes('test')));
  assert.throws(() => questionPayload({ elements: elements.slice(0, 1), names: new Map() }));
});

test('a reply fills the form only when every id and result fits its kind', () => {
  const { sent } = questionPayload({ elements, names: new Map() });
  const good = { kind: 'lab-next', picks: [1, 2], results: [null, 'above'], days: 90, reason: 'why' };
  const check = (change) => checkQuestion(JSON.stringify({ ...good, ...change }), sent);
  assert.deepEqual(check({}).steps, [{ picks: ['s|1'], is: null }, { picks: ['s|3'], is: 'above' }]);
  for (const bad of [{ kind: 'other' }, { picks: [1, 9] }, { picks: [1, 3] }, { picks: [2, 2] }, { results: [null, null] },
    { results: ['above', 'above'] }, { days: 0 }, { reason: ' ' }, { extra: 1 }]) assert.equal(check(bad), null);
  assert.equal(checkQuestion('no', sent), null);
});

test('the kinds match the ones the form offers', () => {
  const form = readFileSync(join(__dirname, '../../../apps/web/src/Guide.jsx'), 'utf8');
  assert.deepEqual([...form.matchAll(/\{ id: '([a-z-]+)', title: '([^']+)'/g)].map((m) => [m[1], m[2]]),
    KINDS.map((k) => [k.id, k.title]));
});
