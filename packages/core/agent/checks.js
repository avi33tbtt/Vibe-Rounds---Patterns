// Checks on what a discovery rests on, their order, and a count of everything a run tried (row P17.8, ND-47).
// Each check is shown on its own, never added into one score (ND-18). The cut-offs are demo values (ND-6).
const ENOUGH = 30; // patients in the smallest group
const GAP = 0.1; // difference from the base rate, as the Signal view (ND-34)
const SHARE_APART = 0.1;
const YEARS_APART = 10;
const MOST_MISSING = 0.2;

const RANKING = 'Rejected last. Then the largest difference from the base rate, then the largest smallest group.';

const check = (name, state, detail) => ({ name, state, detail });
const stepsOf = (runs, operation) => runs.flatMap((r) => r.steps.filter((s) => s.operation === operation));

function baseRateGap(runs) {
  const gaps = stepsOf(runs, 'element').flatMap((s) => [...(s.recordedWith ?? []), ...(s.treatments ?? [])])
    .filter((e) => typeof e.share === 'number' && typeof e.baseRate === 'number').map((e) => Math.abs(e.share - e.baseRate));
  return gaps.length ? Math.max(...gaps) : null;
}

// Only a comparison holds two groups side by side. Nothing is adjusted or computed within a stratum.
function makeUp(runs) {
  const groups = stepsOf(runs, 'overview');
  if (runs.length !== 2 || groups.length !== 2) return check('Age and sex', 'not checked', 'Not a comparison of two groups');
  const female = groups.map((g) => {
    const n = g.sex?.find((s) => s.name === 'female')?.patients ?? 0;
    return typeof n === 'number' ? n / g.patients : null;
  });
  const ages = groups.map((g) => g.age?.median ?? null);
  if (female.includes(null) || ages.includes(null)) return check('Age and sex', 'not checked', 'A group’s age or sex is hidden');
  const apart = Math.abs(female[0] - female[1]) >= SHARE_APART || Math.abs(ages[0] - ages[1]) >= YEARS_APART;
  return check('Age and sex', apart ? 'not met' : 'met', `${apart ? 'The groups differ' : 'The groups are alike'}: median age `
    + `${ages[0]} and ${ages[1]}. Results within one age or sex were not computed.`);
}

function missingData(runs) {
  const worst = runs.flatMap((r) => (r.coverage ?? []).filter((c) => typeof c.patients === 'number')
    .map((c) => ({ name: c.name, share: c.patients / r.patients }))).sort((a, b) => b.share - a.share)[0];
  if (!worst || worst.share <= MOST_MISSING) return check('Missing data', 'met', 'No gap affects more than 20% of a group');
  return check('Missing data', 'not met', `${worst.name}: ${Math.round(worst.share * 100)}% of a group`);
}

// result: the view of the step a discovery rests on, { runs }. Returns { checks, gap, smallest }.
function checksOf(result) {
  const runs = (result?.runs ?? []).filter((r) => r.steps && typeof r.patients === 'number');
  if (!runs.length) return { checks: [check('Denominator', 'not met', 'No group could be shown')], gap: null, smallest: 0 };
  const smallest = Math.min(...runs.map((r) => r.patients));
  const gap = baseRateGap(runs);
  const window = stepsOf(runs, 'sequences')[0]?.windowDays;
  return {
    smallest, gap,
    checks: [
      check('Denominator', smallest >= ENOUGH ? 'met' : 'not met', `Smallest group: ${smallest} patients`),
      gap === null ? check('Base rate', 'not checked', 'This result holds no share with a base rate')
        : check('Base rate', gap >= GAP ? 'met' : 'not met', `Largest difference: ${Math.round(gap * 100)} points`),
      makeUp(runs),
      window ? check('Time window', 'met', `Each step within ${window} days`)
        : check('Time window', 'not checked', 'Records are counted together whenever they were made'),
      missingData(runs),
    ],
  };
}

// Discoveries with their checks, in the order of RANKING. Each: { run, number, status, result }.
const rank = (discoveries) => discoveries.map((d) => ({ ...d, ...checksOf(d.result) }))
  .sort((a, b) => (a.status === 'rejected') - (b.status === 'rejected')
    || (b.gap ?? -1) - (a.gap ?? -1) || b.smallest - a.smallest || Number(b.run) - Number(a.run) || a.number - b.number);

// Everything one run tried. A dead end is an operation that ran and that no saved discovery rests on.
function tried(steps) {
  const done = steps.filter((s) => s.outcome === 'done' && !['inspect', 'propose'].includes(s.operation));
  const used = new Set(done.filter((s) => s.operation === 'save_discovery').map((s) => Number(s.arguments.step)));
  const ran = done.filter((s) => s.operation !== 'save_discovery');
  const refused = steps.filter((s) => s.outcome === 'refused' && s.operation !== 'propose');
  return { ran: ran.length, refused: refused.length, deadEnds: ran.filter((s) => !used.has(s.number)).length };
}

module.exports = { checksOf, rank, tried, RANKING };
