// The only thing a model is given about a pattern (ND-21): names, codes and masked aggregates.
// It is built field by field, so anything else handed in is left behind.
const { STATES } = require('../patterns/statistics.js');

const CODE = /^[A-Za-z0-9._-]{1,40}$/;
const SYSTEM = /^[A-Za-z0-9:/._-]{1,120}$/;

const refuse = (what) => { throw new Error(`Cannot send this to a model: ${what}`); };
const cell = (n) => (n === '<5' || (Number.isInteger(n) && (n === 0 || n >= 5)) ? n : refuse('a count'));
const ratio = (x) => (x === null || (typeof x === 'number' && x >= 0 && x <= 1) ? x : refuse('a share'));

// definition: a stored pattern definition. result: a stored run result. names: { a, b } from the loaded
// terminology only, never from the patient data; null when there is none.
function buildPayload({ definition, result, names = {} }) {
  const side = (which) => {
    const { system, code } = definition[which];
    // An "any of these" step has no one code, and is not sent as if it had.
    if (!system || !code || !SYSTEM.test(system) || !CODE.test(code)) refuse(`the ${which} code is not shaped like a code`);
    return { system, code, name: typeof names[which] === 'string' ? names[which].slice(0, 200) : null };
  };
  if (definition.a.is || definition.b.is) refuse('a pattern with a lab step, which would be sent without its condition');
  if (definition.absent) refuse('a pattern with absent steps, which would be sent without them');
  if (definition.stepWindows) refuse('a pattern with its own window per step, which would be sent as one window');
  const days = (n) => (Number.isInteger(n) ? n : refuse('a number of days'));
  return {
    pattern: {
      a: side('a'), b: side('b'),
      windowDays: days(definition.windowDays), minFollowUpDays: days(definition.minFollowUpDays),
    },
    evidence: {
      patientsWithA: cell(result.patientsWithA),
      counts: Object.fromEntries(STATES.map((state) => [state, cell(result.counts[state])])),
      share: ratio(result.share),
      interval: result.interval && { low: ratio(result.interval.low), high: ratio(result.interval.high) },
    },
  };
}

module.exports = { buildPayload };
