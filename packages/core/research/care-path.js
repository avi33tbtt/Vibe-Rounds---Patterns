// The order in which a patient's investigations, and separately treatments, are first recorded (row P18.7).
// Each element counts from its first day-dated record of one time kind, and every row names its kind (ND-5).
// Same day is one step. A patient with an element of no known day is unknown for that track, never guessed
// (ND-17). Recorded order only: not why anything was done. Pure.
const SMALL = 5;
const MOST = 20; // rows of each table, a demo value (ND-6)
const KINDS = ['onset', 'effective', 'encounter', 'recorded'];
const TRACKS = ['investigations', 'treatments'];

const bump = (table, key) => { table[key] = (table[key] ?? 0) + 1; };
const startTrack = () => ({ any: 0, unknown: 0, holders: {}, first: {}, together: {}, moves: {} });
const startCarePaths = () => Object.fromEntries(TRACKS.map((t) => [t, startTrack()]));

// records: one patient's [{ key, timeKind, start }] of one track.
function addTrack(state, records) {
  if (!records.length) return;
  state.any += 1;
  const firsts = [...Map.groupBy(records, (r) => r.key)].map(([key, mine]) => {
    const dated = mine.filter((r) => r.start?.length >= 10).sort((a, b) => a.start.localeCompare(b.start));
    const found = KINDS.map((kind) => dated.find((r) => r.timeKind === kind)).find(Boolean);
    return found && { key, kind: found.timeKind, day: found.start.slice(0, 10) };
  });
  if (firsts.some((f) => !f)) {
    state.unknown += 1;
    return;
  }
  const steps = [...Map.groupBy(firsts.sort((a, b) => a.day.localeCompare(b.day)), (f) => f.day).values()];
  const id = (...found) => JSON.stringify(found.map((f) => [f.key, f.kind]));
  for (const f of firsts) bump(state.holders, id(f));
  for (const f of steps[0]) bump(state.first, id(f));
  for (const a of firsts) for (const b of firsts) if (a !== b) bump(state.together, id(a, b));
  for (let i = 1; i < steps.length; i++) {
    for (const a of steps[i - 1]) for (const b of steps[i]) bump(state.moves, id(a, b));
  }
}

function addCarePath(state, byTrack) {
  for (const track of TRACKS) addTrack(state[track], byTrack[track]);
  return state;
}

// ND-2. A row is listed only when it, and what is left of each count it is part of, are 0 or 5 or more.
function rowsOf(table, wholes) {
  return Object.entries(table)
    .filter(([id, n]) => n >= SMALL && wholes(id).every((of) => of === n || of - n >= SMALL))
    .sort(([a, x], [b, y]) => y - x || a.localeCompare(b)).slice(0, MOST)
    .map(([id, patients]) => ({ steps: JSON.parse(id).map(([key, kind]) => ({ key, kind })), patients }));
}

function trackOf({ any, unknown, holders, first, together, moves }, splitOf) {
  if (any < SMALL) return { patients: '<5' };
  const ordered = any - unknown;
  return {
    patients: any,
    order: splitOf({ ordered, unknown }),
    first: rowsOf(first, (id) => [ordered, holders[id]]),
    transitions: rowsOf(moves, (id) => [ordered, together[id]]),
  };
}

const carePathsOf = (state, splitOf) => Object.fromEntries(TRACKS.map((t) => [t, trackOf(state[t], splitOf)]));

module.exports = { startCarePaths, addCarePath, carePathsOf };
