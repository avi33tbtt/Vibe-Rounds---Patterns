// A pattern definition, "A then B" (ND-11). The same meaning always gives the same text and hash.
const { createHash } = require('node:crypto');

const text = (v) => typeof v === 'string' && v.trim() !== '' && v.length <= 255;
const days = (v) => Number.isInteger(v) && v >= 1 && v <= 36500;

// Returns { definition, hash }, or throws with what is wrong. Defaults are the demo values of ND-30.
function definePattern({ a, b, windowDays = 90, minFollowUpDays = 90 } = {}) {
  for (const [name, side] of [['a', a], ['b', b]]) {
    if (!text(side?.system) || !text(side?.code)) throw new Error(`${name} needs a system and a code`);
  }
  if (a.system === b.system && a.code === b.code) throw new Error('a and b must be different elements');
  if (!days(windowDays) || !days(minFollowUpDays)) throw new Error('Days must be a whole number from 1 to 36500');
  // Keys in a fixed order: this is the canonical form.
  const definition = {
    a: { code: a.code, system: a.system }, b: { code: b.code, system: b.system },
    minFollowUpDays, type: 'a-then-b', windowDays,
  };
  return { definition, hash: createHash('sha256').update(JSON.stringify(definition)).digest('hex') };
}

module.exports = { definePattern };
