// Which patients are "similar", by the features chosen (plan section 15, row P13.1). Pure.
// A patient is { id, found: [{ system, code, group }], labs? }, where group is "diagnosis", "finding" or null, as
// the insight rows give it, and labs are as labs.js takes them. A missing record is never a negative (ND-17): exclude drops only who has a record.
const { LAB_LENSES } = require('./labs.js');
const { EVENT_LENSES } = require('./events.js');

const MODES = ['all', 'any', 'atLeast'];
const MOST = 50; // a guard on request size, not a clinical rule
const MOST_PROFILE = 200; // the same, for the elements of one profile
const OVERLAP = 0.5; // default cut-off, a demo value (ND-6)
const SEXES = ['female', 'male', 'other'];
const BANDS = ['under 40', '40 to 64', '65 and over'];

const keyOf = ({ system, code }) => `${system}|${code}`;
const isElement = (e) => typeof e?.system === 'string' && e.system !== '' && typeof e.code === 'string' && e.code !== '';
const codesOf = (patient) => new Set(patient.found.filter((r) => r.group).map(keyOf));

// Jaccard overlap (ND-38): shared codes over all codes of the two.
function overlapOf(codes, elements) {
  const wanted = new Set(elements.map(keyOf));
  const shared = [...wanted].filter((key) => codes.has(key)).length;
  const all = wanted.size + codes.size - shared;
  return all ? shared / all : 0;
}

// Each lens says what is wrong with a feature, or null, and whether a patient has it. A lens that reads dated
// results answers with the results it used instead of true.
const LENSES = {
  diagnosis: {
    wrong: (f) => (isElement(f) ? null : 'needs a system and a code'),
    test: (codes, f) => codes.has(keyOf(f)),
  },
  // Shares most of a whole set of diagnoses and findings (row P13.2).
  profile: {
    wrong: ({ elements, overlap = OVERLAP }) => {
      if (!Array.isArray(elements) || !elements.length || elements.length > MOST_PROFILE || !elements.every(isElement)) {
        return `needs 1 to ${MOST_PROFILE} elements`;
      }
      // 0 would match patients who share nothing.
      return Number.isFinite(overlap) && overlap > 0 && overlap <= 1 ? null : 'needs an overlap above 0 and up to 1';
    },
    test: (codes, { elements, overlap = OVERLAP }) => overlapOf(codes, elements) >= overlap,
  },
  // Age band and sex (row P13.12). "unknown" cannot be asked for: a missing value is not one.
  ageSex: {
    wrong: ({ sex, band }) => {
      if (sex === undefined && band === undefined) return 'needs a sex, an age band or both';
      return (sex === undefined || SEXES.includes(sex)) && (band === undefined || BANDS.includes(band))
        ? null : 'needs a known sex and age band';
    },
    test: (_codes, { sex, band }, { person }) =>
      (sex === undefined || person?.sex === sex) && (band === undefined || person?.ageBand === band),
  },
  ...LAB_LENSES,
  ...EVENT_LENSES,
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
  const wanted = features.filter((f) => !f.exclude && !f.require).length;
  if (mode === 'atLeast' && !(Number.isInteger(k) && k >= 1 && k <= wanted)) {
    throw new Error('k is a whole number from 1 to the number of features not excluded');
  }
}

// request: { mode, k, features: [{ lens, exclude?, ... }] }. Returns [{ id, matched, used? }] sorted by id, so the
// order says nothing. matched lists the positions of the features the patient has: why they are in the group.
// used holds, by position, the dated results a lab feature went by. With only excluded features, everyone without
// them is in.
function matchGroup(patients, request) {
  check(request);
  const { mode, k, features } = request;
  // A required feature is needed whatever the mode, and the mode counts only the others (row P13.15).
  const wanted = features.filter((f) => !f.exclude && !f.require).length;
  const needed = { all: wanted, any: Math.min(1, wanted), atLeast: k }[mode];
  const group = [];
  for (const patient of patients) {
    const codes = codesOf(patient);
    const has = features.map((f) => LENSES[f.lens].test(codes, f, patient));
    if (has.some((yes, i) => yes && features[i].exclude)) continue;
    if (features.some((f, i) => f.require && !has[i])) continue;
    const matched = features.flatMap((f, i) => (has[i] && !f.exclude ? [i] : []));
    if (matched.filter((i) => !features[i].require).length < needed) continue;
    const used = Object.fromEntries(matched.filter((i) => Array.isArray(has[i])).map((i) => [i, has[i]]));
    group.push({ id: patient.id, matched, ...(Object.keys(used).length && { used }) });
  }
  return group.sort((a, b) => a.id.localeCompare(b.id));
}

module.exports = { matchGroup, codesOf, keyOf, overlapOf, LENSES, MODES, OVERLAP };
