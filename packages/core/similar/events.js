// Lenses over treatments, order and age at first record (plan section 15, row P13.13). Pure.
// A patient has events: [{ system, code, time, timeKind }], the first record of an element per kind of time, and
// birth. time may be null. Each answer names the kind of date it went by (ND-5). No record is no negative (ND-17).
const { ageAt } = require('../elements/strata.js');

const KINDS = ['onset', 'effective', 'recorded']; // the preference, one kind per element
const MOST_STEPS = 5; // a guard on request size, not a clinical rule
const DAY = 86400000;

const isElement = (e) => typeof e?.system === 'string' && e.system !== '' && typeof e.code === 'string' && e.code !== '';
const eventsOf = (patient, { system, code }) => (patient.events ?? []).filter((e) => e.system === system && e.code === code);
const shown = ({ system, code, time, timeKind }) => ({ system, code, time, timeKind });

// The first record dated to the day, of the most preferred kind of time the element has, or undefined.
function firstOf(patient, element) {
  const dated = eventsOf(patient, element).filter((e) => e.time?.length >= 10);
  return KINDS.map((kind) => dated.find((e) => e.timeKind === kind)).find(Boolean);
}

const daysBetween = (a, b) => (Date.parse(b.time.slice(0, 10)) - Date.parse(a.time.slice(0, 10))) / DAY;
const isWhole = (n) => Number.isInteger(n) && n >= 0;

const EVENT_LENSES = {
  // Had a medication or procedure, dated or not.
  treatment: {
    wrong: (f) => (isElement(f) ? null : 'needs a system and a code'),
    test: (_codes, f, patient) => eventsOf(patient, f).length > 0,
  },
  // First records in this order, each on a later day than the one before, and within so many days of it if asked.
  sequence: {
    wrong: ({ elements, within }) => {
      if (!Array.isArray(elements) || elements.length < 2 || elements.length > MOST_STEPS || !elements.every(isElement)) {
        return `needs 2 to ${MOST_STEPS} elements`;
      }
      return within === undefined || (isWhole(within) && within > 0) ? null : 'needs a whole number of days';
    },
    test: (_codes, { elements, within = Infinity }, patient) => {
      const steps = elements.map((e) => firstOf(patient, e));
      const inOrder = steps.every((step, i) => step
        && (i === 0 || (daysBetween(steps[i - 1], step) > 0 && daysBetween(steps[i - 1], step) <= within)));
      return inOrder ? steps.map(shown) : false;
    },
  },
  // Age when the element was first recorded, inside a range. Both ends count.
  ageAtFirst: {
    wrong: (f) => {
      if (!isElement(f)) return 'needs a system and a code';
      return isWhole(f.min) && isWhole(f.max) && f.min <= f.max ? null : 'needs a youngest and an oldest age';
    },
    test: (_codes, f, patient) => {
      const first = firstOf(patient, f);
      const age = first && ageAt(patient.birth, first.time);
      return age !== undefined && age !== null && age >= f.min && age <= f.max ? [shown(first)] : false;
    },
  },
};

module.exports = { EVENT_LENSES, firstOf };
