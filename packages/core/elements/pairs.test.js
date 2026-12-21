const { test } = require('node:test');
const assert = require('node:assert/strict');
const { pairTreatments } = require('./pairs.js');

test('pair rows keep one diagnosis together, in the same order whatever the input order (R11)', () => {
  const item = (code, start) => ({ system: 's', code, start });
  const diagnoses = [item('d1', '2020-01-01'), item('d2', '2019-01-01')];
  const treatments = [item('t1', '2022-01-01'), item('t2', '2021-01-01')];
  const rows = (d, t) => pairTreatments(d, t).linked.map((p) => `${p.diagnosis.code} ${p.treatment.code}`);
  assert.deepEqual(rows(diagnoses, treatments), ['d2 t2', 'd2 t1', 'd1 t2', 'd1 t1']);
  assert.deepEqual(rows([...diagnoses].reverse(), [...treatments].reverse()), rows(diagnoses, treatments));
});

test('a year alone is not "before" a day in that year', () => {
  const item = (code, start) => ({ system: 's', code, start });
  assert.equal(pairTreatments([item('d', '2020-03-10')], [item('t', '2020')]).notLinked[0].relation, 'unknown');
});
