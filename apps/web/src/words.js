// Count words come from docs/glossary.md; a number is never shown without one (ND-15).
export const count = (n, word) => `${n} ${n === 1 ? word.replace(/s$/, '') : word}`;

const SYSTEMS = {
  'http://snomed.info/sct': 'SNOMED CT', 'http://www.nlm.nih.gov/research/umls/rxnorm': 'RxNorm',
  'http://loinc.org': 'LOINC', 'http://hl7.org/fhir/sid/cvx': 'CVX',
};
export const codeText = ({ system, code }) => (code ? `${SYSTEMS[system] ?? system} ${code}` : 'No code');

// A pattern step: one element, or "any of these".
export const stepText = (step) => (step.anyOf ? `(${step.anyOf.map(codeText).join(' or ')})` : codeText(step));
// The window of every step after the first: one number, or one for each when they differ.
export const windowText = ({ windowDays, stepWindows }) => stepWindows?.join(', then ') ?? windowDays;
export const ABSENT_NOTE = 'It also has an absent step, which is not shown here yet.';
