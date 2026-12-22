const { test } = require('node:test');
const assert = require('node:assert/strict');
const { checkStep } = require('./step.js');

const run = { action: 'run', operation: 'sequences', arguments: {}, reason: 'Look for chains' };

test('agent step: a listed operation or finish is taken, anything else is refused', () => {
  assert.deepEqual(checkStep(`\`\`\`json\n${JSON.stringify(run)}\n\`\`\``), { step: run });
  assert.deepEqual(checkStep('{"action":"finish","reason":" done "}'), { step: { action: 'finish', reason: 'done' } });
  for (const bad of [
    'run sequences', '[]', 'null', '', JSON.stringify({ ...run, operation: 'sql' }),
    JSON.stringify({ ...run, sql: 'SELECT 1' }), JSON.stringify({ ...run, arguments: [] }),
    JSON.stringify({ ...run, reason: '' }), JSON.stringify({ ...run, reason: 'x'.repeat(501) }),
    JSON.stringify({ ...run, action: 'script' }), JSON.stringify({ action: 'finish' }), 'x'.repeat(9000),
    JSON.stringify({ ...run, operation: 'constructor' }),
  ]) {
    const found = checkStep(bad);
    assert.ok(found.refused && !found.step, bad.slice(0, 60));
  }
});
