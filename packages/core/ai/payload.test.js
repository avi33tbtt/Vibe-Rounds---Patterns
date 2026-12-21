const { test } = require('node:test');
const assert = require('node:assert/strict');
const { evidenceFromStates } = require('../patterns/evidence.js');
const { buildPayload } = require('./payload.js');

const definition = { a: { system: 'http://snomed.info/sct', code: '59621000' }, b: { system: 'http://loinc.org', code: '4548-4' },
  windowDays: 90, minFollowUpDays: 90 };
const result = evidenceFromStates([...Array(20).fill('B after A'), ...Array(10).fill('no B recorded'), 'unknown']);

test('no patient row can reach the payload, however it is handed in (ND-21)', () => {
  const row = { patientId: 'SYN-SECRET', birthDate: '1970-03-04', time_start: '2020-05-06' };
  const payload = buildPayload({
    definition: { ...definition, note: row, a: { ...definition.a, ...row } },
    result: { ...result, ...row, states: [row], rows: [row], limits: ['SYN-SECRET'], counts: { ...result.counts, 'SYN-SECRET': row } },
    names: { a: 'Hypertension', b: row, c: row },
    patients: [row],
  });
  const sent = JSON.stringify(payload);
  for (const secret of ['SYN-SECRET', '1970-03-04', '2020-05-06']) assert.ok(!sent.includes(secret), secret);
  assert.equal(payload.pattern.a.name, 'Hypertension');
  assert.equal(payload.pattern.b.name, null);
  assert.equal(payload.evidence.counts.unknown, '<5');
});

test('an unmasked small count or free text in a code is refused (ND-2)', () => {
  const small = { ...result, counts: { ...result.counts, unknown: 1 } };
  assert.throws(() => buildPayload({ definition, result: small }), /a count/);
  const text = { ...definition, a: { system: 's', code: 'Mr Ram, ward 4' } };
  assert.throws(() => buildPayload({ definition: text, result }), /not shaped like a code/);
});
