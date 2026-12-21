// DEMO CONTENT, NOT APPROVED (ND-14): the content owner (Vibe Rounds) has not reviewed these lists.
// Covers only codes of the test patient. Anything not listed is "other finding" / "not set".
const SNOMED = 'http://snomed.info/sct';
const RXNORM = 'http://www.nlm.nih.gov/research/umls/rxnorm';
const LOINC = 'http://loinc.org';

const CLASSES = {
  'clinical condition': { [SNOMED]: ['59621000', '271737000'] },
  pregnancy: { [SNOMED]: ['72892002'] },
  'social determinant': { [SNOMED]: ['473461003', '160903007', '266948004', '422650009'] },
  'clinical workflow': { [SNOMED]: ['314529007'] },
};
const KINDS = {
  treatment: { [RXNORM]: ['310798', '314076'], [SNOMED]: ['76601001'] },
  screening: { [SNOMED]: ['171207006'] },
  investigation: { [LOINC]: ['4548-4', '18262-6', '2339-0'] },
};
const DEFAULT_DIAGNOSIS_CLASSES = ['clinical condition', 'pregnancy'];

const find = (lists, system, code) => Object.keys(lists).find((name) => lists[name][system]?.includes(code));

// An element is system plus code (ND-13).
function classify(system, code) {
  return { class: find(CLASSES, system, code) ?? 'other finding', kind: find(KINDS, system, code) ?? 'not set' };
}

module.exports = { classify, DEFAULT_DIAGNOSIS_CLASSES };
