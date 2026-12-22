// Which patients are "similar", by the features chosen (plan section 15, row P13.1). Pure.
// A patient is { id, found: [{ system, code, group }] }, where group is "diagnosis", "finding" or null, as the
// insight rows give it. A missing record is never a negative (ND-17): exclude drops only who has a record.
const MODES = ['all', 'any', 'atLeast'];
const MOST = 50; // a guard on request size, not a clinical rule

const keyOf = ({ system, code }) => `${system}|${code}`;
const isElement = (e) => typeof e?.system === 'string' && e.system !== '' && typeof e.code === 'string' && e.code !== '';
const codesOf = (patient) => new Set(patient.found.filter((r) => r.group).map(keyOf));

// Each lens says what is wrong with a feature, or null, and whether a patient has it.
const LENSES = {
  diagnosis: {
    wrong: (f) => (isElement(f) ? null : 'needs a system and a code'),
    test: (codes, f) => codes.has(keyOf(f)),
  },
};

function check({ mode, k, features }) {
  if (!MODES.includes(mode)) throw new Error('mode is all, any or atLeast');
  if (!Array.isArray(features) || !features.length || features.length > MOST) {
    throw new Error(`1 to ${MOST} features are needed`);
  }
  for (const [i, f] of features.entries()) {
    if (!Object.hasOwn(LENSES, f?.lens)) throw new Error(`Feature ${i + 1} has no known lens`);
    const wrong = LENSES[f.lens].wrong(f);
    if (wrong) throw new Error(`Feature ${i + 1} ${wrong}`);
  }
  const wanted = features.filter((f) => !f.exclude).length;
  if (mode === 'atLeast' && !(Number.isInteger(k) && k >= 1 && k <= wanted)) {
    throw new Error('k is a whole number from 1 to the number of features not excluded');
  }
}

// request: { mode, k, features: [{ lens, exclude?, ... }] }. Returns [{ id, matched }] sorted by id, so the order
// says nothing. matched lists the positions of the features the patient has: why they are in the group.
// With only excluded features, everyone without them is in.
function matchGroup(patients, request) {
  check(request);
  const { mode, k, features } = request;
  const wanted = features.filter((f) => !f.exclude).length;
  const needed = { all: wanted, any: Math.min(1, wanted), atLeast: k }[mode];
  const group = [];
  for (const patient of patients) {
    const codes = codesOf(patient);
    const has = features.map((f) => LENSES[f.lens].test(codes, f));
    if (has.some((yes, i) => yes && features[i].exclude)) continue;
    const matched = features.flatMap((f, i) => (has[i] && !f.exclude ? [i] : []));
    if (matched.length >= needed) group.push({ id: patient.id, matched });
  }
  return group.sort((a, b) => a.id.localeCompare(b.id));
}

module.exports = { matchGroup, codesOf, keyOf, LENSES, MODES };
