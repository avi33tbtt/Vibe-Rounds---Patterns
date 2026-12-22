// Two cohorts side by side (row P18.5): who is in each, what is recorded for them, lab flags and an outcome.
// Crude counts only: nothing is adjusted or tested. Pure.
const { STATES } = require('./outcomes.js');

const SMALL = 5;
const MOST = 20; // rows of each table, a demo value (ND-6)
const SIDES = ['a', 'b'];

const safe = (n, of) => (n === 0 || n >= SMALL) && (of - n === 0 || of - n >= SMALL);

const startComparison = () => ({ groups: { a: 0, b: 0, both: 0, neither: 0 }, conditions: {}, treatments: {}, labs: {}, outcomes: {} });

// side: 'a', 'b', 'both' or 'neither'. Only patients of exactly one group are described.
// found: { conditions: [key], treatments: [key], labs: [{ key, above, below }], outcome?: state }, keys distinct.
function addToComparison(state, side, found) {
  state.groups[side] += 1;
  if (!SIDES.includes(side)) return state;
  const at = (table, key) => (table[key] ??= { a: { n: 0, above: 0, below: 0 }, b: { n: 0, above: 0, below: 0 } })[side];
  for (const table of ['conditions', 'treatments']) for (const key of found[table]) at(state[table], key).n += 1;
  for (const { key, above, below } of found.labs) {
    const cell = at(state.labs, key);
    cell.n += 1;
    cell.above += above ? 1 : 0;
    cell.below += below ? 1 : 0;
  }
  if (found.outcome) at(state.outcomes, found.outcome).n += 1;
  return state;
}

const gap = (row) => Math.abs(row.a.share - row.b.share);
const largest = (rows) => rows.sort((x, y) => gap(y) - gap(x) || (x.key < y.key ? -1 : 1)).slice(0, MOST);

// ND-2. An element is listed only when, in both groups, those with it and those without it are each 0 or 5 or more.
function rowsOf(table, sizes) {
  return largest(Object.entries(table).filter(([, c]) => SIDES.every((s) => safe(c[s].n, sizes[s])))
    .map(([key, c]) => ({ key, a: { patients: c.a.n, share: c.a.n / sizes.a }, b: { patients: c.b.n, share: c.b.n / sizes.b } })));
}

// The same for a test; its range counts are hidden in both groups when either group would give one away.
function labRowsOf(table, sizes) {
  const rows = rowsOf(table, sizes);
  return rows.map((row) => {
    const c = table[row.key];
    const range = (field) => (SIDES.every((s) => safe(c[s][field], c[s].n))
      ? Object.fromEntries(SIDES.map((s) => [s, { patients: c[s][field], share: c[s].n ? c[s][field] / c[s].n : 0 }])) : null);
    return { ...row, above: range('above'), below: range('below') };
  });
}

// ND-2: each of the four parts must be 0 or 5 or more, and both groups at least 5. Else nothing is compared,
// since the parts can be worked out from each other and from the counts the tabs show.
function comparisonOf({ groups, conditions, treatments, labs, outcomes }, splitOf, { outcome = false } = {}) {
  if (groups.a < SMALL || groups.b < SMALL || Object.values(groups).some((n) => n > 0 && n < SMALL)) {
    return { withheld: 'A group, or a part left out, would have fewer than 5 patients' };
  }
  const states = (side) => splitOf(Object.fromEntries(Object.keys(STATES).map((s) => [s, outcomes[s]?.[side].n ?? 0])))
    .map((row) => ({ ...row, name: STATES[row.name] }));
  return {
    groups, conditions: rowsOf(conditions, groups), treatments: rowsOf(treatments, groups), labs: labRowsOf(labs, groups),
    outcomes: outcome ? { a: states('a'), b: states('b') } : null,
  };
}

module.exports = { startComparison, addToComparison, comparisonOf };
