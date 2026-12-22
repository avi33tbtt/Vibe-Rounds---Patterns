// A pattern definition, "A then B" (ND-11) or a longer chain "A then B then C ..." (ND-43). The same meaning always gives the same text and hash.
const { createHash } = require('node:crypto');

const text = (v) => typeof v === 'string' && v.trim() !== '' && v.length <= 255;
const days = (v) => Number.isInteger(v) && v >= 1 && v <= 36500;

const MOST_STEPS = 50; // a guard on query size, not a clinical rule
const MOST_ANY = 20; // the same, for the elements of one "any of these" step

// The elements of a step: one, or each of an "any of these" step.
const elementsOf = (step) => step.anyOf ?? [step];
// A lab step (row P14.1) also says what the result must be: `is`. Without it, any record of the element counts.
const LAB_STEPS = ['above', 'below', 'rising', 'falling'];
const keyOf = ({ system, code, is }) => JSON.stringify([system, code, ...(is ? [is] : [])]);

// One element, or { anyOf: [elements] }, sorted and without repeats so the order given changes nothing.
function cleanStep(side, number) {
  const element = (e) => {
    if (!text(e?.system) || !text(e?.code)) throw new Error(`Step ${number} needs a system and a code`);
    if (e.is === undefined) return { code: e.code, system: e.system };
    if (!LAB_STEPS.includes(e.is)) throw new Error(`Step ${number} is ${LAB_STEPS.join(' or ')}, or has no condition`);
    return { code: e.code, is: e.is, system: e.system };
  };
  if (side?.anyOf === undefined) return element(side);
  if (!Array.isArray(side.anyOf) || !side.anyOf.length || side.anyOf.length > MOST_ANY || side.system || side.code) {
    throw new Error(`Step ${number} needs either one element or 1 to ${MOST_ANY} elements in anyOf`);
  }
  const found = new Map(side.anyOf.map(element).map((e) => [keyOf(e), e]));
  const list = [...found.keys()].sort().map((key) => found.get(key));
  return list.length > 1 ? { anyOf: list } : list[0];
}

// Every step of a stored definition, in order.
const stepsOf = ({ a, b, via = [] }) => [a, ...via, b];

// A step { absent: element or { anyOf } } must not be recorded there (ND-49). Those are kept apart in `absent`, after
// being the index of the recorded step each follows, so a, via and b stay the recorded steps.
// Takes { a, b } or { steps: [...] }, and optionally stepWindows, one window per step after the first. Returns { definition, hash }, or throws with what is wrong.
// Defaults are the demo values of ND-30. Two steps keep the old form, so their fingerprints do not change.
function definePattern({ a, b, steps = [a, b], windowDays = 90, stepWindows, minFollowUpDays = 90 } = {}) {
  if (!Array.isArray(steps) || steps.length < 2 || steps.length > MOST_STEPS) {
    throw new Error(`A pattern needs 2 to ${MOST_STEPS} steps`);
  }
  const clean = [];
  const excluded = new Map(); // index of the recorded step before -> elements
  steps.forEach((side, i) => {
    if (side?.absent === undefined) return clean.push(cleanStep(side, i + 1));
    if (!clean.length) throw new Error('The first step cannot be an absent one');
    if ([side.absent, ...(side.absent.anyOf ?? [])].some((e) => e?.is !== undefined)) {
      throw new Error(`Step ${i + 1}: an absent step cannot be a lab step`);
    }
    if (side.system || side.code || side.anyOf) throw new Error(`Step ${i + 1} is either recorded or absent, not both`);
    const after = clean.length - 1;
    return excluded.set(after, [...(excluded.get(after) ?? []), ...elementsOf(cleanStep(side.absent, i + 1))]);
  });
  if (clean.length < 2) throw new Error('A pattern needs at least 2 steps that must be recorded');
  // Absent steps side by side mean the same as one "any of these" absent step.
  const absent = [...excluded].map(([after, list]) => ({ after, ...cleanStep({ anyOf: list }, after + 1) }));
  const shared = (one, other) => elementsOf(one).some((e) => elementsOf(other).some((o) => keyOf(o) === keyOf(e)));
  if (absent.some((x) => clean[x.after + 1] && shared(x, clean[x.after + 1]))) {
    throw new Error('An absent element cannot also be the next step');
  }
  if (clean.some((s, i) => i && shared(s, clean[i - 1]))) {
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
  const longest = differ ? Math.max(...stepWindows) : stepWindows?.[0] ?? windowDays;
  // An absent step after the last one has no step window, so it keeps the common window when that would be lost.
  const trailing = absent.find((x) => x.after === clean.length - 1);
  if (trailing && longest !== windowDays) trailing.within = windowDays;
  // Keys in a fixed order: this is the canonical form. In a chain, b is the last step.
  const definition = {
    a: clean[0], ...(absent.length && { absent }), b: clean.at(-1), minFollowUpDays, ...(differ && { stepWindows: [...stepWindows] }),
    type: clean.length > 2 ? 'chain' : 'a-then-b', ...(clean.length > 2 && { via: clean.slice(1, -1) }),
    windowDays: longest,
  };
  return { definition, hash: createHash('sha256').update(JSON.stringify(definition)).digest('hex') };
}

module.exports = { definePattern, stepsOf, elementsOf, MOST_STEPS, LAB_STEPS };
