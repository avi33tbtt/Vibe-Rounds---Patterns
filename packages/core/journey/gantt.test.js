const { test } = require('node:test');
const assert = require('node:assert/strict');
const { ganttOf } = require('./gantt.js');

const element = (code, kind, name = 'other finding', types = []) => ({ system: 's', code, meaning: code, class: name, kind, types });
const point = (code, type, start, extra = {}) => ({ system: 's', code, resource_type: type, time_start: start, time_end: null, content: {}, flag: null, ...extra });

test('lanes are grouped, labs flagged and the active rule applied', () => {
  const { groups } = ganttOf({
    elements: [element('dx', 'not set', 'clinical condition', ['Condition']),
      element('gone', 'not set', 'clinical condition', ['Condition']), element('rx', 'treatment'),
      element('lab', 'investigation')],
    points: [
      point('dx', 'Condition', '2020-01-01'),
      point('gone', 'Condition', '2020-01-01', { time_end: '2020-02-01' }),
      point('rx', 'MedicationRequest', '2020-01-01', { content: { status: 'completed' } }),
      point('lab', 'Observation', '2021-06-01', { content: { valueQuantity: { value: 9, unit: 'u' } },
        flag: { referenceRange: [{ high: { value: 5, unit: 'u' } }] } }),
      point('lab', 'Observation', null),
    ],
    encounters: [{ class: 'AMB', time_start: '2021-06-01', time_end: null }],
  });
  assert.deepEqual(groups.map((g) => g.key), ['diagnoses', 'treatments', 'labs', 'encounters']);
  const of = (code) => groups.flatMap((g) => g.lanes).find((l) => l.code === code);
  assert.equal(of('dx').active, 'no end recorded');
  assert.equal(of('gone').active, null);
  assert.equal(of('rx').active, null);
  assert.deepEqual(of('lab').ticks, [{ date: '2021-06-01', flag: 'high' }]);
  assert.equal(of('lab').undated, 1);
  assert.deepEqual(of('lab').results, [{ date: '2021-06-01', value: '9 u', flag: 'high' }]);
  assert.equal(of('rx').results, undefined);
});
