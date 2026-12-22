// When a lab step of a pattern happened for one patient (plan section 16, row P14.1). Pure.
// results: that patient's records of the step's lab, each { time, timeKind, value, unit, flag }.
// High and low come only from the source's flag or stored range (ND-6). A result with neither does not count,
// which is not a negative finding (ND-17). A time not written down comes back as null, never skipped.
const { flagOf } = require('../labs/flag.js');
const { HIGH, LOW } = require('../population/values.js');
const { trendOf } = require('../similar/labs.js');

const FLAGS = { above: HIGH, below: LOW };
const TRENDS = ['rising', 'falling'];
const WINDOW = 3; // dated times a trend is read over, a demo value (ND-6)

// Rising or falling at a time: that result and the two times before it, by the rule of the trend lens (10% of
// the median counts as level). One unit and one kind of time are read at once, never mixed (ND-5, ND-6). Where
// a unit has 3 or more numbers and one has no date, the trend could include it, so a null is given too.
function trendTimes(results, is) {
  const numbers = results.filter((r) => Number.isFinite(r.value));
  const found = [];
  for (const mine of Map.groupBy(numbers, (r) => r.unit ?? '').values()) {
    for (const rows of Map.groupBy(mine.filter((r) => r.time), (r) => r.timeKind).values()) {
      const times = [...new Set(rows.map((r) => r.time))].sort();
      for (let i = WINDOW - 1; i < times.length; i += 1) {
        const window = new Set(times.slice(i - WINDOW + 1, i + 1));
        if (trendOf(rows.filter((r) => window.has(r.time)))?.is === is) found.push(times[i]);
      }
    }
    if (mine.length >= WINDOW && mine.some((r) => !r.time)) found.push(null);
  }
  return found;
}

// The times the step is taken at, as outcomeOf wants the times of any step.
function stepTimes(results, is) {
  if (TRENDS.includes(is)) return trendTimes(results, is);
  if (!Object.hasOwn(FLAGS, is)) throw new Error('A lab step is above, below, rising or falling');
  return results.filter((r) => FLAGS[is].includes(flagOf(r.value, r.unit, r.flag ?? {}).flag)).map((r) => r.time ?? null);
}

module.exports = { stepTimes };
