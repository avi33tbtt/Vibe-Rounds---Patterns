// One patient's outcome for "A then B" (ND-17, ND-30). The states are never merged.
const { order } = require('../elements/pairs.js');

const DAY = 86400000;
const between = (from, to) => (from.length >= 10 && to.length >= 10
  ? (Date.parse(to.slice(0, 10)) - Date.parse(from.slice(0, 10))) / DAY : null);

// a and b: every start time of that element for the patient. lastSeen: the patient's latest record time.
// Returns null when the patient has no A. The first A and the first B decide.
function outcomeOf({ a, b, lastSeen }, { windowDays, minFollowUpDays }) {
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
    if (days <= windowDays) return 'B after A';
  }
  const followed = lastSeen ? between(start, lastSeen) : null;
  if (followed === null) return 'unknown';
  return followed < minFollowUpDays ? 'insufficient follow-up' : 'no B recorded';
}

module.exports = { outcomeOf };
