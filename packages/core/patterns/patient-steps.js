// One patient against a pattern's steps (plan section 20, row P19.12a). Each step is "recorded", "not recorded"
// or "unknown", judged by the outcome's own rule (ND-17, ND-30) so it agrees with the evidence runs. Pure.
const { stepsOf } = require('./definition.js');
const { outcomeOf, EXCLUDED } = require('./outcome.js');

// patient: { a, b, rest, lastSeen, absent? } as outcomeOf wants it. Returns { outcome, steps }: outcome is null when
// the first step is not recorded; steps are in the pattern's order, absent ones after the step they follow.
// `elsewhere` marks a step that has records, none of them taken by the pattern's order and windows.
function patientSteps(patient, definition) {
  const { absent = [], ...recorded } = patient;
  const reached = [];
  const base = outcomeOf(recorded, definition, reached);
  const times = [patient.a, patient.b, ...patient.rest];
  const last = times.length - 1;
  const steps = stepsOf(definition).map((step, i) => {
    if (i < reached.length) return { step, status: 'recorded', day: reached[i] };
    // A date not written in full could be the one that takes the step.
    const unsure = times[i].some((t) => !t || t.length < 10) || (i === reached.length && base === 'unknown');
    if (times[i].length && unsure) return { step, status: 'unknown' };
    return { step, status: 'not recorded', ...(times[i].length && { elsewhere: true }) };
  });
  // Each absent step on its own. Where its gap cannot be looked at, the answer is unknown, never "not recorded".
  const gaps = absent.map((x, j) => {
    // Only the steps up to the end of the gap count, so an undated later step leaves an earlier gap as it is.
    const upTo = { ...recorded, rest: patient.rest.slice(0, x.after) };
    const before = outcomeOf(upTo, definition);
    const found = outcomeOf({ ...upTo, absent: [x] }, definition);
    const open = reached[x.after] && (x.after === last || reached[x.after + 1]
      || ['no B recorded', 'insufficient follow-up'].includes(before));
    let status = 'unknown';
    if (found === EXCLUDED) status = 'recorded';
    else if (open && found === before && before !== 'unknown') status = 'not recorded';
    return { after: x.after, step: definition.absent[j], absent: true, status };
  });
  const all = outcomeOf(patient, definition);
  return {
    outcome: all,
    steps: steps.flatMap((s, i) => [s, ...gaps.filter((g) => g.after === i).map(({ after: _after, ...g }) => g)]),
  };
}

module.exports = { patientSteps };
