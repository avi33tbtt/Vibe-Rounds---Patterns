// The most frequent chains (plan section 16, row P14.6). Pure. A patient counts for a chain when the pattern made of
// it would be completed, by the outcome's own rule, so a discovered count agrees with the saved pattern.
// Chains are grown level by level, since no chain is completed by more patients than the chain it starts with.
const { outcomeOf } = require('./outcome.js');

const SMALL = 5;
const MOST_ELEMENTS = 100; // the most frequent elements chains are built from, a guard on size
const BEAM = 50; // chains of each length that are grown further
const MOST_SHOWN = 20; // chains listed for each length
const MOST_LENGTH = 4; // a demo value (ND-6)

const ranked = (tally, most) => Object.entries(tally).filter(([, n]) => n >= SMALL)
  .sort(([x, m], [y, n]) => n - m || (x < y ? -1 : 1)).slice(0, most);

const startDiscovery = () => ({ tally: {}, levels: [] }); // levels[i]: ranked chains of length i + 1

// records: { element key: every start time }. Adds one patient to the tally of the length now being counted.
function addPatient(state, records, { windowDays }) {
  const count = (chain) => {
    const name = JSON.stringify(chain);
    state.tally[name] = (state.tally[name] ?? 0) + 1;
  };
  if (!state.levels.length) return Object.keys(records).forEach((key) => count([key]));
  const rule = { windowDays, minFollowUpDays: 1 }; // follow-up decides only what is said of those who did not finish
  const elements = state.levels[0].map(([name]) => JSON.parse(name)[0]).filter((key) => Object.hasOwn(records, key));
  const done = ([a, b, ...rest]) => outcomeOf({
    a: records[a], b: records[b], rest: rest.map((key) => records[key]), lastSeen: null,
  }, rule) === 'B after A';
  for (const [name] of state.levels.at(-1).slice(0, BEAM)) {
    const chain = JSON.parse(name);
    if (!chain.every((key) => Object.hasOwn(records, key)) || (chain.length > 1 && !done(chain))) continue;
    for (const key of elements) if (!chain.includes(key) && done([...chain, key])) count([...chain, key]);
  }
  return undefined;
}

// Call once every patient has been added.
function endLevel(state) {
  state.levels.push(ranked(state.tally, state.levels.length ? BEAM : MOST_ELEMENTS));
  state.tally = {};
}

// Chains of 2 or more steps, most patients first. ND-2: a chain under 5 is not listed, and a count within 4 of the
// chain it starts with is hidden, as the funnel does.
function chainsOf({ levels }) {
  const counts = new Map(levels.flat());
  return levels.slice(1).flatMap((level) => level.slice(0, MOST_SHOWN)).map(([name, patients]) => {
    const keys = JSON.parse(name);
    const before = counts.get(JSON.stringify(keys.slice(0, -1)));
    return { keys, patients: before - patients > 0 && before - patients < SMALL ? null : patients };
  });
}

module.exports = { startDiscovery, addPatient, endLevel, chainsOf, MOST_LENGTH, MOST_ELEMENTS, BEAM, MOST_SHOWN };
