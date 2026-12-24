// When other elements are recorded relative to one selected element (plan section 11, ND-33). Built up one
// slice of patients at a time. First record against first record, and each pair of time kinds is its own row
// (ND-5). Order is not cause (ND-1); dates too coarse to order stay "unknown" (ND-17).
const { order } = require('./pairs.js');
const { maskSmall } = require('./small-cells.js');

const DAY = 86400000;
const STATES = { before: 'before', 'same time': 'same', after: 'after', unknown: 'unknown' };
// Demo bands (ND-6): days between the two first records.
const GAPS = ['under30', 'under365', 'more', 'unknown'];

const keyOf = ({ system, code }) => `${system}|${code}`;
const shown = (patients) => maskSmall({ patients }).patients;
const zeros = (names) => Object.fromEntries(names.map((n) => [n, 0]));

function band(from, to) {
  if (from.length < 10 || to.length < 10) return 'unknown';
  const days = Math.abs(Date.parse(to.slice(0, 10)) - Date.parse(from.slice(0, 10))) / DAY;
  return days < 30 ? 'under30' : days < 365 ? 'under365' : 'more';
}

// Earliest record of each element and time kind. A record with no date keeps start null.
function firsts(rows) {
  const found = new Map();
  for (const r of rows) {
    const id = `${keyOf(r)}|${r.timeKind}`;
    const old = found.get(id);
    if (!old || (r.start && (!old.start || r.start < old.start))) found.set(id, r);
  }
  return [...found.values()];
}

const startTiming = () => ({ others: new Map() });

// byPatient: Map(patient -> rows of { system, code, timeKind, start }).
function addTiming(timing, byPatient, selected) {
  const wanted = keyOf(selected);
  for (const rows of byPatient.values()) {
    const all = firsts(rows);
    for (const mine of all.filter((r) => keyOf(r) === wanted)) {
      for (const other of all.filter((r) => keyOf(r) !== wanted)) {
        const id = `${keyOf(other)}|${mine.timeKind}|${other.timeKind}`;
        const row = timing.others.get(id) ?? {
          system: other.system, code: other.code, fromKind: mine.timeKind, toKind: other.timeKind, patients: 0,
          states: zeros(Object.values(STATES)), gaps: { before: zeros(GAPS), after: zeros(GAPS) },
        };
        const state = STATES[order(mine.start, other.start)];
        row.patients += 1;
        row.states[state] += 1;
        if (row.gaps[state]) row.gaps[state][band(mine.start, other.start)] += 1;
        timing.others.set(id, row);
      }
    }
  }
  return timing;
}

// Parts add up to a shown total, so one small part hides them all (ND-2).
const masked = (parts) => (Object.values(parts).some((n) => n > 0 && n < 5) ? null : parts);

// Sorted by code, so the order says nothing about hidden numbers. open: nothing hidden, for the owner who asked
// (ND-57).
function finishTiming(timing, open = false) {
  return [...timing.others].sort(([a], [b]) => a.localeCompare(b)).map(([, row]) => {
    if (open) return { ...row };
    const states = shown(row.patients) === row.patients ? masked(row.states) : null;
    return {
      ...row,
      patients: shown(row.patients),
      states,
      gaps: { before: states && masked(row.gaps.before), after: states && masked(row.gaps.after) },
    };
  });
}

const AFTER = ['unknown', 'none', 'under365', 'more'];

// Days from the first record of the selected element to the patient's last day-dated record of the same
// time kind. A first record with no day is "unknown", never zero (ND-17). Demo bands (ND-6).
function addFollowUp(timing, byPatient, selected) {
  const wanted = keyOf(selected);
  timing.followUp ??= {};
  for (const rows of byPatient.values()) {
    for (const mine of firsts(rows.filter((r) => keyOf(r) === wanted))) {
      const counts = timing.followUp[mine.timeKind] ??= zeros(AFTER);
      const last = rows.filter((r) => r.timeKind === mine.timeKind && r.last).map((r) => r.last).sort().at(-1);
      if (!mine.start || mine.start.length < 10) counts.unknown += 1;
      else {
        const days = (Date.parse(last.slice(0, 10)) - Date.parse(mine.start.slice(0, 10))) / DAY;
        counts[days <= 0 ? 'none' : days < 365 ? 'under365' : 'more'] += 1;
      }
    }
  }
  return timing;
}

const finishFollowUp = (timing, open = false) => Object.entries(timing.followUp ?? {}).sort(([a], [b]) => a.localeCompare(b))
  .map(([timeKind, counts]) => ({ timeKind, bands: open ? counts : masked(counts) }));

// A trend is possible with numeric results in one unit on 2 or more days, on or after the first day of the
// selected element. labs: Map(patient -> rows of { system, code, unit, days }).
function addLabTrend(timing, byPatient, labs, selected) {
  const wanted = keyOf(selected);
  timing.labs ??= new Map();
  for (const [patient, rows] of byPatient) {
    for (const mine of firsts(rows.filter((r) => keyOf(r) === wanted))) {
      if (!mine.start || mine.start.length < 10) continue;
      const from = mine.start.slice(0, 10);
      for (const { system, code, unit, days } of labs.get(patient) ?? []) {
        if (days.filter((d) => d >= from).length < 2) continue;
        const id = JSON.stringify([system, code, unit, mine.timeKind]);
        const row = timing.labs.get(id) ?? { system, code, unit, fromKind: mine.timeKind, patients: 0 };
        row.patients += 1;
        timing.labs.set(id, row);
      }
    }
  }
  return timing;
}

const finishLabTrend = (timing, open = false) => [...timing.labs ?? []].sort(([a], [b]) => a.localeCompare(b))
  .map(([, row]) => ({ ...row, patients: open ? row.patients : shown(row.patients) }));

module.exports = { startTiming, addTiming, finishTiming, addFollowUp, finishFollowUp, addLabTrend, finishLabTrend };
