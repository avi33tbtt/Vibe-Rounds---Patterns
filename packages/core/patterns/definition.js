// A pattern definition, "A then B" (ND-11) or a longer chain "A then B then C ..." (ND-43). The same meaning always gives the same text and hash.
const { createHash } = require('node:crypto');

const text = (v) => typeof v === 'string' && v.trim() !== '' && v.length <= 255;
const days = (v) => Number.isInteger(v) && v >= 1 && v <= 36500;

const MOST_STEPS = 50; // a guard on query size, not a clinical rule

// Every step of a stored definition, in order.
const stepsOf = ({ a, b, via = [] }) => [a, ...via, b];

// Takes { a, b } or { steps: [...] }, and optionally stepWindows, one window per step after the first. Returns { definition, hash }, or throws with what is wrong.
// Defaults are the demo values of ND-30. Two steps keep the old form, so their fingerprints do not change.
function definePattern({ a, b, steps = [a, b], windowDays = 90, stepWindows, minFollowUpDays = 90 } = {}) {
  if (!Array.isArray(steps) || steps.length < 2 || steps.length > MOST_STEPS) {
    throw new Error(`A pattern needs 2 to ${MOST_STEPS} steps`);
  }
  const clean = steps.map((side, i) => {
    if (!text(side?.system) || !text(side?.code)) throw new Error(`Step ${i + 1} needs a system and a code`);
    return { code: side.code, system: side.system };
  });
  if (clean.some((s, i) => i && s.system === clean[i - 1].system && s.code === clean[i - 1].code)) {
    throw new Error('Steps next to each other must be different elements');
  }
  if (!days(windowDays) || !days(minFollowUpDays)) throw new Error('Days must be a whole number from 1 to 36500');
  if (stepWindows !== undefined && !(Array.isArray(stepWindows) && stepWindows.length === clean.length - 1
    && stepWindows.every(days))) {
    throw new Error('Step windows need one whole number of days, 1 to 36500, for each step after the first');
  }
  // Equal windows mean the same as one window, so they keep that form and its fingerprint. When they differ,
  // windowDays is the longest of them.
  const differ = stepWindows?.some((w) => w !== stepWindows[0]);
  // Keys in a fixed order: this is the canonical form. In a chain, b is the last step.
  const definition = {
    a: clean[0], b: clean.at(-1), minFollowUpDays, ...(differ && { stepWindows: [...stepWindows] }),
    type: clean.length > 2 ? 'chain' : 'a-then-b', ...(clean.length > 2 && { via: clean.slice(1, -1) }),
    windowDays: differ ? Math.max(...stepWindows) : stepWindows?.[0] ?? windowDays,
  };
  return { definition, hash: createHash('sha256').update(JSON.stringify(definition)).digest('hex') };
}

module.exports = { definePattern, stepsOf };
