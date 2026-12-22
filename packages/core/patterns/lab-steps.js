// When a lab step of a pattern happened for one patient (plan section 16, row P14.1). Pure.
// results: that patient's records of the step's lab, each { time, timeKind, value, unit, flag }.
// High and low come only from the source's flag or stored range (ND-6). A result with neither does not count,
// which is not a negative finding (ND-17). A time not written down comes back as null, never skipped.
const { flagOf } = require('../labs/flag.js');
const { HIGH, LOW } = require('../population/values.js');

const FLAGS = { above: HIGH, below: LOW };

// The times the step is taken at, as outcomeOf wants the times of any step.
function stepTimes(results, is) {
  if (!Object.hasOwn(FLAGS, is)) throw new Error('A lab step is above or below');
  return results.filter((r) => FLAGS[is].includes(flagOf(r.value, r.unit, r.flag ?? {}).flag)).map((r) => r.time ?? null);
}

module.exports = { stepTimes };
