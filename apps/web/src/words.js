// Count words come from docs/glossary.md; a number is never shown without one (ND-15).
export const count = (n, word) => `${n} ${n === 1 ? word.replace(/s$/, '') : word}`;

const SYSTEMS = {
  'http://snomed.info/sct': 'SNOMED CT', 'http://www.nlm.nih.gov/research/umls/rxnorm': 'RxNorm',
  'http://loinc.org': 'LOINC', 'http://hl7.org/fhir/sid/cvx': 'CVX',
};
export const codeText = ({ system, code }) => (code ? `${SYSTEMS[system] ?? system} ${code}` : 'No code');

// Names the server knows for codes, so steps read as words. A code with no name shows as the code.
const names = new Map();
export const learnNames = (list) => {
  names.clear();
  for (const e of list) names.set(`${e.system}|${e.code}`, e.meaning);
};
export const termText = (e) => {
  const name = names.get(`${e.system}|${e.code}`);
  return name ? `${name} (${codeText(e)})` : codeText(e);
};

// A pattern step: one element, or "any of these".
export const LAB_IS = { above: 'above range', below: 'below range', rising: 'rising', falling: 'falling' };
const elementText = (e) => (e.is ? `${termText(e)} ${LAB_IS[e.is]}` : termText(e));
export const stepText = (step) => (step.anyOf ? `(${step.anyOf.map(elementText).join(' or ')})` : elementText(step));
// Every step of a definition in order, absent ones as "no X".
export const patternSteps = ({ a, b, via = [], absent = [] }) => [a, ...via, b].flatMap((step, i) => [
  stepText(step), ...absent.filter((x) => x.after === i).map((x) => `no ${stepText(x)}`),
]);
// The window of every step after the first: one number, or one for each when they differ.
export const windowText = ({ windowDays, stepWindows, absent = [] }) => {
  const trailing = absent.find((x) => x.within);
  return `${stepWindows?.join(', then ') ?? windowDays}${trailing ? `; absent after the last step: ${trailing.within}` : ''}`;
};
