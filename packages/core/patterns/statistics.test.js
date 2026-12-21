const { test } = require('node:test');
const assert = require('node:assert/strict');
const { crudeStatistics, wilson, STATES } = require('./statistics.js');
const { generateCohort } = require('./cohort.js');
const { outcomeOf } = require('./outcome.js');

// Reference values: statsmodels proportion_confint(method='wilson', alpha=0.05), rounded to 4 places.
// The first two rows also match Newcombe (1998), Statistics in Medicine 17, method 3.
const REFERENCE = [
  [81, 263, 0.2553, 0.3662], [15, 148, 0.0624, 0.1605], [0, 20, 0, 0.1611], [1, 29, 0.0061, 0.1718],
  [0, 10, 0, 0.2775], [5, 10, 0.2366, 0.7634], [10, 10, 0.7225, 1], [3, 7, 0.1582, 0.7495], [1, 1, 0.2065, 1],
];

test('Wilson interval matches the reference values', () => {
  for (const [x, n, low, high] of REFERENCE) {
    const got = wilson(x, n);
    assert.ok(Math.abs(got.low - low) < 0.00006, `${x}/${n} low ${got.low}`);
    assert.ok(Math.abs(got.high - high) < 0.00006, `${x}/${n} high ${got.high}`);
  }
});

test('Wilson interval refuses impossible input', () => {
  assert.throws(() => wilson(1, 0), /n >= 1/);
  assert.throws(() => wilson(5, 4), /0 <= x <= n/);
  assert.throws(() => wilson(-1, 4), /0 <= x <= n/);
  assert.throws(() => wilson(1.5, 4), /0 <= x <= n/);
});

test('counts keep every state apart and the share uses all patients with A (ND-17, ND-30)', () => {
  const states = [...Array(3).fill('B after A'), ...Array(4).fill('no B recorded'), 'B before A', 'same time',
    'insufficient follow-up', 'unknown', null];
  const result = crudeStatistics(states);
  assert.equal(result.patientsWithA, 11); // the null patient has no A
  assert.deepEqual(Object.keys(result.counts), STATES);
  assert.equal(result.counts['no B recorded'], 4);
  assert.equal(result.counts['insufficient follow-up'], 1);
  assert.equal(result.share, 3 / 11);
  const ref = wilson(3, 11);
  assert.deepEqual(result.interval, ref);
  assert.ok(result.interval.low < result.share && result.share < result.interval.high);
  assert.ok(result.limits.some((l) => /not proof/.test(l)));
  assert.ok(!('pValue' in result) && !('score' in result)); // no p-value, no combined score (ND-18)
});

test('no patients with A gives no share, and a bad state is refused', () => {
  const none = crudeStatistics([null, null]);
  assert.equal(none.patientsWithA, 0);
  assert.equal(none.share, null);
  assert.equal(none.interval, null);
  assert.throws(() => crudeStatistics(['B soon after A']), /Unknown outcome state/);
});

// A 95% interval misses the truth about 1 time in 20, so one seed proves nothing. Over 100 seeds it should
// hold the worked-out truth about 95 times; 88 is three standard deviations below that.
test('across 100 seeds the 95% interval holds the worked-out truth (ND-26)', () => {
  for (const scenario of ['planted', 'null']) {
    let held = 0;
    for (let seed = 1; seed <= 100; seed += 1) {
      const cohort = generateCohort({ scenario, patients: 1000, seed });
      const result = crudeStatistics(cohort.patients.map((p) => outcomeOf(p, { windowDays: 90, minFollowUpDays: 90 })));
      const { crude } = cohort.truth.expected;
      if (result.interval.low <= crude && crude <= result.interval.high) held += 1;
    }
    assert.ok(held >= 88, `${scenario}: interval held the truth ${held} of 100 times`);
  }
});
