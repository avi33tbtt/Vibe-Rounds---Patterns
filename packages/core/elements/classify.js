// DEMO CONTENT, NOT APPROVED (ND-14): the content owner (Vibe Rounds) has not reviewed these lists.
// Covers only codes of the test patient, as overrides. Any other code is classed from what its records are (ND-43).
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

// Name tags that mark a Condition record as something other than an illness (SNOMED CT style).
const NOT_ILLNESS = /\((finding|situation|person)\)\s*$/i;

// An element is system plus code (ND-13). types: the resource types of its records; name: its display name;
// numeric: it has a number value. With none of these, an unlisted code stays "other finding" / "not set".
function classify(system, code, { types = [], name = null, numeric = false } = {}) {
  const has = (...wanted) => wanted.some((t) => types.includes(t));
  const fallbackClass = has('Condition') && !NOT_ILLNESS.test(name ?? '') ? 'clinical condition' : 'other finding';
  let fallbackKind = 'not set';
  if (has('MedicationRequest', 'MedicationStatement', 'Immunization')) fallbackKind = 'treatment';
  else if (has('Procedure')) fallbackKind = 'procedure';
  else if (numeric && has('Observation')) fallbackKind = 'investigation';
  return { class: find(CLASSES, system, code) ?? fallbackClass, kind: find(KINDS, system, code) ?? fallbackKind };
}

// What was done for a patient: shown with treatments. Only "treatment" is paired with a diagnosis.
const isIntervention = ({ kind }) => kind === 'treatment' || kind === 'procedure';

module.exports = { classify, isIntervention, DEFAULT_DIAGNOSIS_CLASSES };
