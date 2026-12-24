// The statistical and ML methods that run as jobs (row P26.4b). Each has a version (raise it when its output
// changes), settings(body) giving checked settings or throwing, and result(data, settings) giving a result that
// is already masked (ND-2) and holds no patient ids. data: { timelines, leftOut, names, patients }.
const KINDS = ['onset', 'effective', 'recorded', 'encounter']; // one per run, never mixed (ND-5)

// A number in range, or the given default.
function number(value, fallback, min, max, name) {
  const n = value ?? fallback;
  if (!Number.isInteger(n) || n < min || n > max) throw new Error(`${name} must be a whole number from ${min} to ${max}`);
  return n;
}

function timeKind(value = 'onset') {
  if (!KINDS.includes(value)) throw new Error(`The kind of date must be one of: ${KINDS.join(', ')}`);
  return value;
}

const shown = (n) => (n > 0 && n < 5 ? '<5' : n);

// How much of the batch a timeline of one kind of date can use.
const coverage = {
  version: 1,
  settings: (body) => ({ timeKind: timeKind(body.timeKind) }),
  result: ({ timelines, leftOut, patients }) => {
    // Either part being small hides both, or one gives the other away.
    const small = [timelines.size, leftOut.patients].some((n) => n > 0 && n < 5);
    return { patients: shown(patients), used: small ? null : timelines.size, leftOut: small ? null : leftOut.patients };
  },
};

module.exports = { METHODS: { coverage }, number, timeKind, shown };
