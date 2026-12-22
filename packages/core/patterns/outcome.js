// One patient's outcome for "A then B" (ND-17, ND-30). The states are never merged.
const { order } = require('../elements/pairs.js');

const DAY = 86400000;
const between = (from, to) => (from.length >= 10 && to.length >= 10
  ? (Date.parse(to.slice(0, 10)) - Date.parse(from.slice(0, 10))) / DAY : null);

// a and b: every start time of that element for the patient. lastSeen: the patient's latest record time.
// Returns null when the patient has no A. The first A and the first B decide.
// rest: times of each later step of a chain; b is then the second step, and "B after A" means every step was
// reached, each within the window of the one before. Each later step takes its first time not before that one.
// stepWindows, when given, holds the window of each step after the first and takes the place of windowDays.
function outcomeOf({ a, b, rest = [], lastSeen }, { windowDays, stepWindows, minFollowUpDays }) {
  if (!a.length) return null;
  const [start] = a.filter(Boolean).sort();
  if (!start) return 'unknown';
  if (b.length) {
    if (b.some((t) => !t)) return 'unknown'; // an undated B could be the first one
    const [first] = [...b].sort();
    const found = order(start, first);
    if (found === 'before') return 'B before A';
    if (found !== 'after') return found; // same time, or unknown
    const days = between(start, first);
    if (days === null) return 'unknown';
    if (days <= (stepWindows?.[0] ?? windowDays)) {
      return chainFrom(first, rest, lastSeen, { windowDays, stepWindows, minFollowUpDays });
    }
  }
  return missing(start, lastSeen, minFollowUpDays);
}

// No next step in time: was the patient followed long enough to say so?
function missing(from, lastSeen, minFollowUpDays) {
  const followed = lastSeen ? between(from, lastSeen) : null;
  if (followed === null) return 'unknown';
  return followed < minFollowUpDays ? 'insufficient follow-up' : 'no B recorded';
}

function chainFrom(previous, rest, lastSeen, { windowDays, stepWindows, minFollowUpDays }) {
  let from = previous;
  for (const [i, times] of rest.entries()) {
    if (times.some((t) => !t)) return 'unknown';
    const next = [...times].sort().find((t) => order(from, t) !== 'before');
    if (next) {
      const found = order(from, next);
      if (found !== 'after') return found;
      const days = between(from, next);
      if (days === null) return 'unknown';
      if (days <= (stepWindows?.[i + 1] ?? windowDays)) { from = next; continue; }
    }
    return missing(from, lastSeen, minFollowUpDays);
  }
  return 'B after A';
}

module.exports = { outcomeOf };
