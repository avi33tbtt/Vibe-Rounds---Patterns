const { test } = require('node:test');
const assert = require('node:assert/strict');
const { agentReportOf } = require('./report.js');

test('agent report: method, dead ends, refused replies, discoveries and limits; model text is escaped', () => {
  const view = { runs: [{ patients: '<5', steps: [{ operation: 'overview', patients: '<5' }] }] };
  const step = (number, operation, outcome, more) => ({ number, operation, outcome, arguments: {}, reason: '', calls: 1, ...more });
  const body = agentReportOf({
    run: { id: 2, batch: 1, objective: 'Look [here](http://x)', provider: 'p', model: 'm', createdAt: '2026-01-01' },
    state: 'done',
    steps: [step(1, 'cohort', 'done', { view }), step(2, 'population', 'done', { view }),
      step(3, null, 'refused', { reason: 'Not on the list' }), step(4, 'save_discovery', 'done', { arguments: { step: 1 } })],
    discoveries: [{ number: 4, fromStep: 1, question: '<b>q</b>\n# heading', note: 'n', status: 'candidate', result: view }],
  });
  for (const text of [/2 operations that ran, 1 dead ends, 1 refused/, /population \(done, dead end\)/,
    /Nothing ran: Not on the list/, /Status, set by a person: candidate/, /not cause/]) assert.match(body, text);
  assert.doesNotMatch(body, /cohort \(done, dead end\)|<b>|\n# heading|\[here\]\(/);
});
