// Says before a call when it will add little (R10). DEMO WORDING AND WORD LIST, NOT APPROVED (ND-6).
const BROAD = /\b(panel|bundle|care|procedure|check-?up|unspecified|other|not otherwise specified)\b/i;

// names: { a, b } from the loaded terminology, null when there is none.
function warningsFor({ a, b }) {
  return [['A', a], ['B', b]].flatMap(([side, name]) => {
    if (!name) return [`${side} has no name loaded, so the model sees only a code and can say little.`];
    return BROAD.test(name) ? [`${side} ("${name}") looks broad or like a bundle, so the model can say little.`] : [];
  });
}

module.exports = { warningsFor };
