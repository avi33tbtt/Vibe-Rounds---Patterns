const { test } = require('node:test');
const assert = require('node:assert/strict');
const { viewRun, viewElements } = require('./view.js');

const names = new Map([['s|1', 'One'], ['s|2', 'x'.repeat(300)]]);
const run = (eligible, steps) => ({
  batch: 'secret-batch', elements: {},
  feasibility: { eligible, of: 100, runnable: true, left: [{ name: 'age', patients: null }], coverage: [], followUp: [], ids: ['p1'] },
  steps,
});

test('agent view: only listed fields, and no count of 1 to 4, ids, rows or exact dates', () => {
  const view = viewRun(run(50, [
    { op: 'overview', result: { patients: 50, records: 90, first: '2020-03-07', last: '2021-09-30', ids: ['p1'], byAge: {},
      recordsPerPatient: { average: 2, q1: 1, median: 2, q3: 3 }, age: { average: 50, q1: 4, median: 5, q3: 6, range: [1, 99] },
      ageKnown: [], sex: [{ name: 'female', patients: 3 }], rows: ['p1'] } },
    { op: 'element', result: { patients: 50, age: [], sex: [], years: [], values: { p1: 1 },
      goesWith: [{ system: 's', code: '2', patients: 7, share: 0.14, baseRate: 0.2, meaning: 'ignored' },
        { system: 'bad system', code: '1', patients: 9 }], treatments: [] } },
    { op: 'sequences', result: { windowDays: 90, chains: [
      { steps: [{ system: 's', code: '1' }, { system: 's', code: '2' }], patients: null },
      { steps: [{ system: 's', code: '1' }, { system: 'no', code: 'a b' }], patients: 9 }] } },
    { op: 'timeline', result: { rows: ['p1'] } },
  ]), names, []);
  const text = JSON.stringify(view);
  assert.doesNotMatch(text, /p1|secret|03-07|09-30|ignored|range":\[|bad system/);
  assert.deepEqual(view.steps.map((s) => s.operation), ['overview', 'element', 'sequences']);
  assert.deepEqual(view.steps[0].sex, [{ name: 'female', patients: '<5' }]);
  assert.equal(view.steps[1].recordedWith[0].name.length, 200);
  assert.deepEqual([view.steps[2].chains.length, view.steps[2].chains[0].patients, view.leftOut[0].patients], [1, '<5', '<5']);
});

test('agent view: a group that is small, or within 5 of an earlier one, is withheld', () => {
  const shown = [100];
  assert.ok(viewRun(run(40, []), names, shown).steps);
  assert.ok(viewRun(run(40, []), names, shown).steps);
  for (const n of [42, 37, 97]) assert.ok(viewRun(run(n, []), names, shown).withheld, String(n));
  assert.deepEqual(shown, [100, 40, 40]);
  assert.equal(viewRun({ feasibility: { eligible: '<5', runnable: false }, steps: [] }, names, shown).patients, '<5');
  const elements = [{ system: 's', code: '1', kind: 'treatment', patients: 8 }, { system: 's', code: '2', kind: 'other', patients: 3 }];
  assert.deepEqual(viewElements(elements, names).elements.map((e) => e.code), ['1']);
});

test('a lab count the summary hides stays hidden, not called under 5', () => {
  const hidden = { patients: null, share: null };
  const view = require('./view.js').viewRun({ feasibility: { runnable: true, eligible: 40, of: 40 }, steps: [{ op: 'labs', result: {
    tests: [{ system: 's', code: '1', unit: '%', patients: 40, range: { judged: 40, above: hidden, below: hidden }, trends: [] }],
  } }] }, new Map(), []);
  assert.deepEqual(view.steps[0].tests[0].range.above, { patients: null, share: null });
});
