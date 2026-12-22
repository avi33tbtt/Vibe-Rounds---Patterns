const { test } = require('node:test');
const assert = require('node:assert/strict');
const { reportOf } = require('./report.js');

test('report: criteria, hidden counts kept hidden, limits, and nothing breaks out of a table', () => {
  const text = reportOf({
    id: 1, createdAt: '2026-12-22', template: { id: 't', version: 2, title: 'T', question: 'Q?' },
    result: {
      batch: '1', cohort: { include: ['c'], exclude: [] }, elements: { c: { system: 's', code: '1' } },
      parameters: { minFollowUpDays: 90, windowDays: 90 }, limits: ['Demo only.'],
      feasibility: { eligible: 9, of: 20, left: [{ name: 'age', patients: null }] },
      steps: [{ op: 'burden', result: { combinations: [{ elements: [{ code: '1', meaning: 'A | B' }], patients: '<5' }] } }],
    },
  });
  for (const part of [/version 2/, /Must have recorded: c \(s 1\)/, /\| age \| – \|/, /A \\\| B \| \\<5 \|/, /Demo only/]) {
    assert.match(text, part);
  }
});
