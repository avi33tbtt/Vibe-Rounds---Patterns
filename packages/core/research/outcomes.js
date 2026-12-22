// An outcome, defined from two elements the person picks (row P18.3): the index element and the outcome element.
// Every state stays apart (ND-17): no record is never "no outcome", and short follow-up is its own state. Pure.
const SMALL = 5;

// state -> words. The order is the order shown.
const STATES = {
  recorded: 'First recorded after the index',
  sameDay: 'First recorded on the index day',
  before: 'Recorded before the index',
  none: 'None recorded, followed long enough',
  short: 'None recorded, follow-up too short',
  unknown: 'Cannot be told: a date is missing',
};

const keyOf = ({ system, code }) => `${system}|${code}`;
const dayOf = (r) => (r.start?.length >= 10 ? r.start.slice(0, 10) : null);

// records: one patient's [{ system, code, start }]. The index day is the first dated record of the index element.
// Days of any time kind are compared, and the report says so.
function outcomeOf(records, { index, outcome }, minFollowUpDays) {
  const days = (element) => records.filter((r) => keyOf(r) === keyOf(element)).map(dayOf);
  const from = days(index).filter(Boolean).sort()[0];
  if (!from) return 'unknown';
  const found = days(outcome);
  const first = found.filter(Boolean).sort()[0];
  if (first) {
    if (first < from) return 'before';
    // An undated record of the outcome could be the earlier one, but it was recorded after the index too.
    return first === from ? 'sameDay' : 'recorded';
  }
  if (found.length) return 'unknown';
  const last = records.map(dayOf).filter(Boolean).sort().at(-1);
  return (Date.parse(last) - Date.parse(from)) / 86400000 >= minFollowUpDays ? 'none' : 'short';
}

const BY = { bySex: 'sex', byAge: 'ageBand' };
const startOutcomes = () => ({ patients: 0, states: {}, bySex: {}, byAge: {} });

// person: { sex, ageBand }.
function addOutcome(tally, state, person) {
  tally.patients += 1;
  tally.states[state] = (tally.states[state] ?? 0) + 1;
  for (const [by, field] of Object.entries(BY)) {
    const group = tally[by][person[field]] ??= {};
    group[state] = (group[state] ?? 0) + 1;
  }
  return tally;
}

// ND-2. The states are split as any split. A breakdown by sex or age is shown only when none of its cells is 1
// to 4, so nothing in it, or left out of it, can be worked out by subtraction.
function outcomesOf(tally, splitOf) {
  if (tally.patients < SMALL) return { patients: '<5' };
  const names = Object.keys(STATES);
  const table = (groups) => {
    const rows = Object.entries(groups).sort(([a], [b]) => a.localeCompare(b))
      .map(([group, counts]) => ({ group, ...Object.fromEntries(names.map((n) => [n, counts[n] ?? 0])) }));
    return rows.every((row) => names.every((n) => row[n] === 0 || row[n] >= SMALL)) ? rows : null;
  };
  return {
    patients: tally.patients,
    states: splitOf(Object.fromEntries(names.map((n) => [n, tally.states[n] ?? 0]))),
    bySex: table(tally.bySex), byAge: table(tally.byAge),
  };
}

module.exports = { STATES, outcomeOf, startOutcomes, addOutcome, outcomesOf };
