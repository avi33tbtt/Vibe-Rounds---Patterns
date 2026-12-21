const { test } = require('node:test');
const assert = require('node:assert/strict');
const { generateCohort } = require('./cohort.js');
const { outcomeOf } = require('./outcome.js');

const RULE = { windowDays: 90, minFollowUpDays: 90 };

// The share of A patients showing "B after A", overall and for one stratum.
function share(cohort, stratum) {
  const states = cohort.patients.filter((p) => !stratum || p.stratum === stratum)
    .map((p) => outcomeOf(p, RULE)).filter(Boolean);
  return { n: states.length, share: states.filter((s) => s === 'B after A').length / states.length, states };
}

test('same seed gives the same cohort, a new seed a different one', () => {
  const one = generateCohort({ scenario: 'planted', patients: 50, seed: 7 });
  assert.deepEqual(generateCohort({ scenario: 'planted', patients: 50, seed: 7 }), one);
  assert.notDeepEqual(generateCohort({ scenario: 'planted', patients: 50, seed: 8 }).patients, one.patients);
  assert.match(one.patients[0].id, /^COH-00001$/);
});

test('planted effect: B follows A far more often than chance (ND-26)', () => {
  const cohort = generateCohort({ scenario: 'planted', patients: 4000, seed: 11 });
  const crude = share(cohort);
  assert.ok(Math.abs(crude.share - cohort.truth.expected.crude) < 0.03, `crude ${crude.share}`);
  assert.ok(crude.share > 10 * cohort.truth.expected.noEffect);
  assert.ok(crude.states.every((s) => ['B after A', 'no B recorded', 'B before A', 'same time'].includes(s)));
});

test('null: A changes nothing, the share stays at chance', () => {
  const cohort = generateCohort({ scenario: 'null', patients: 4000, seed: 12 });
  const { share: found } = share(cohort);
  assert.ok(Math.abs(found - cohort.truth.expected.noEffect) < 0.015, `null ${found}`);
  assert.equal(cohort.truth.expected.crude, cohort.truth.expected.noEffect);
});

test('confounded: crude share is above chance, inside each stratum it is not', () => {
  const cohort = generateCohort({ scenario: 'confounded', patients: 6000, seed: 13 });
  const { expected } = cohort.truth;
  assert.ok(expected.crude > 1.5 * expected.noEffect); // the false signal the crude number would show
  const high = share(cohort, 'high');
  const low = share(cohort, 'low');
  assert.ok(Math.abs(high.share - expected.high) < 0.03, `high ${high.share}`);
  assert.ok(Math.abs(low.share - expected.low) < 0.03, `low ${low.share}`);
  const patients = cohort.patients.filter((p) => p.a.length);
  const inHigh = patients.filter((p) => p.stratum === 'high').length / patients.length;
  assert.ok(inHigh > 0.8, 'A patients are mostly in the high stratum');
});

test('bad input is refused', () => {
  assert.throws(() => generateCohort({ scenario: 'real' }), /scenario must be one of/);
  assert.throws(() => generateCohort({ scenario: 'null', patients: 0 }), /patients must be/);
});
