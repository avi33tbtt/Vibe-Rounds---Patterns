const { test } = require('node:test');
const assert = require('node:assert/strict');
const { summaryPayload, checkSummary, MOST_EVENTS } = require('./summary.js');

const element = { system: 'http://loinc.org', code: '4548-4', class: 'Labs', meaning: 'HbA1c' };
const point = (time, extra) => ({ resource_type: 'Observation', system: element.system, code: element.code,
  time_kind: 'effective', time_start: time, content: { valueQuantity: { value: 7, unit: '%' } }, ...extra });

test('summary payload: offsets and no ids or dates; a long record is cut, oldest and undated first', () => {
  const { payload, sent, leftOut } = summaryPayload({ elements: [element],
    points: [point('2024-03-11', { patient_id: 'SECRET' }), point('2024-03-01'), point(undefined)] });
  assert.deepEqual(payload.events.map((e) => [e.ref, e.day, e.value]), [[1, 0, '7 %'], [2, 10, '7 %'], [3, null, '7 %']]);
  assert.ok(!/SECRET|2024/.test(JSON.stringify(payload)));
  assert.equal(sent[1].date, '2024-03-11');
  assert.equal(leftOut, 0);
  const long = summaryPayload({ elements: [element],
    points: [point(undefined), ...Array.from({ length: MOST_EVENTS }, () => point('2024-01-01'))] });
  assert.deepEqual([long.leftOut, long.payload.events.at(-1).day], [1, 0]);
});

test('summary reply: every sentence cites sent events, or the whole reply is refused', () => {
  const sent = [{ date: '2024-01-01' }, { date: '2024-02-01' }];
  const line = (refs, text = 'A result was recorded.') => ({ text, refs });
  const check = (summary, timeline = [line([2]), line([1])]) => checkSummary(JSON.stringify({ summary, timeline }), sent);
  assert.deepEqual(check([line([1, 2])]).timeline.map((t) => t.date), ['2024-01-01', '2024-02-01']);
  for (const bad of [line([3]), line([]), line(['1']), line([1], 'One thing. Another thing.'),
    line([1], 'Recorded on 2024-01-01.')]) assert.equal(check([bad]), null);
  assert.equal(check([line([1])], [line([9])]), null);
  assert.equal(checkSummary('not json', sent), null);
});
