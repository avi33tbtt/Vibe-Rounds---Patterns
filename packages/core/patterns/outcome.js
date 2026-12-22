// One patient's outcome for "A then B" (ND-17, ND-30). The states are never merged.
const { order } = require('../elements/pairs.js');

const DAY = 86400000;
const EXCLUDED = 'excluded element recorded'; // ND-49
const between = (from, to) => (from.length >= 10 && to.length >= 10
  ? (Date.parse(to.slice(0, 10)) - Date.parse(from.slice(0, 10))) / DAY : null);

// a and b: every start time of that element for the patient. lastSeen: the patient's latest record time.
// Returns null when the patient has no A. The first A and the first B decide.
// rest: times of each later step of a chain; b is then the second step, and "B after A" means every step was
// reached, each within the window of the one before. Each later step takes its first time not before that one.
// stepWindows, when given, holds the window of each step after the first and takes the place of windowDays.
// absent, when given, lists what must not be recorded: { after, times, within }, after being the index of the step
// it follows (0 is A). within is read only after the last step, and is windowDays when not given.
// reached, when given, is filled with the time that took each step, in order.
function outcomeOf(patient, rule, reached = []) {
  const state = stateOf(patient, rule, reached);
  return state === null || !patient.absent?.length ? state : withAbsent(state, patient, rule, reached);
}

// An absent element is looked for after its step, up to the next step, or through its window when there is none.
function withAbsent(state, { b, rest = [], lastSeen, absent }, { windowDays, stepWindows, minFollowUpDays }, reached) {
  const last = rest.length + (b ? 1 : 0); // index of the last step
  let unsure = false;
  let tooShort = false;
  for (const { after, times, within } of absent) {
    const from = reached[after];
    const to = reached[after + 1];
    // A step never reached has no gap; a chain broken by order or by a date keeps that state.
    if (!from || (!to && after < last && !['no B recorded', 'insufficient follow-up'].includes(state))) continue;
    const limit = after < last ? stepWindows?.[after] ?? windowDays : within ?? windowDays;
    for (const time of times) {
      const found = order(from, time); // 'unknown' for a time not written down
      if (found === 'unknown') unsure = true;
      if (found !== 'after') continue;
      if (to) {
        const next = order(to, time);
        if (next === 'unknown') unsure = true;
        if (next === 'after' || next === 'unknown') continue;
      } else {
        const days = between(from, time);
        if (days === null) unsure = true;
        if (days === null || days > limit) continue;
      }
      return EXCLUDED;
    }
    // After the last step, "none recorded" needs the same follow-up as any other missing record.
    if (after === last && missing(from, lastSeen, minFollowUpDays) !== 'no B recorded') tooShort = true;
  }
  if (unsure) return 'unknown';
  if (tooShort && state === 'B after A') return missing(reached[last], lastSeen, minFollowUpDays);
  return state;
}

function stateOf({ a, b, rest = [], lastSeen }, { windowDays, stepWindows, minFollowUpDays }, reached) {
  if (!a.length) return null;
  const [start] = a.filter(Boolean).sort();
  if (!start) return 'unknown';
  reached.push(start);
  if (b.length) {
    if (b.some((t) => !t)) return 'unknown'; // an undated B could be the first one
    const [first] = [...b].sort();
    const found = order(start, first);
    if (found === 'before') return 'B before A';
    if (found !== 'after') return found; // same time, or unknown
    const days = between(start, first);
    if (days === null) return 'unknown';
    if (days <= (stepWindows?.[0] ?? windowDays)) {
      reached.push(first);
      return chainFrom(first, rest, lastSeen, { windowDays, stepWindows, minFollowUpDays }, reached);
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

function chainFrom(previous, rest, lastSeen, { windowDays, stepWindows, minFollowUpDays }, reached) {
  let from = previous;
  for (const [i, times] of rest.entries()) {
    if (times.some((t) => !t)) return 'unknown';
    const next = [...times].sort().find((t) => order(from, t) !== 'before');
    if (next) {
      const found = order(from, next);
      if (found !== 'after') return found;
      const days = between(from, next);
      if (days === null) return 'unknown';
      if (days <= (stepWindows?.[i + 1] ?? windowDays)) {
        from = next;
        reached.push(next);
        continue;
      }
    }
    return missing(from, lastSeen, minFollowUpDays);
  }
  return 'B after A';
}

module.exports = { outcomeOf, EXCLUDED };
