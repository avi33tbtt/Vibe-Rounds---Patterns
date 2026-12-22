// Patients with one element by calendar year, sex and age band (row P18.9). Each year also counts the patients
// with any record in it, so a change in recording is not read as a change in illness. Counts only: no test and
// no alert. Pure.
const SMALL = 5;

const startPeriods = () => ({});

// years: every year the patient has a record; found: those with the element. person: { sex, ageBand }.
function addPeriods(state, years, found, person) {
  for (const year of years) {
    const row = state[year] ??= { recorded: 0, with: 0, sex: {}, age: {} };
    row.recorded += 1;
    if (!found.has(year)) continue;
    row.with += 1;
    row.sex[person.sex] = (row.sex[person.sex] ?? 0) + 1;
    row.age[person.ageBand] = (row.age[person.ageBand] ?? 0) + 1;
  }
  return state;
}

// ND-2. A year with under 5 patients recorded is left out. A year's count with the element is hidden when it, or
// the rest of that year, is 1 to 4, and then as any split, so it cannot be worked out from the other years.
// A breakdown is shown only when no count is hidden or left out and none of its cells is 1 to 4.
function periodsOf(state, splitOf) {
  const all = Object.entries(state).sort(([a], [b]) => a.localeCompare(b));
  const shown = all.filter(([, r]) => r.recorded >= SMALL);
  const complementSmall = shown.filter(([, r]) => r.recorded > r.with && r.recorded - r.with < SMALL).map(([y]) => y);
  const split = new Map(splitOf(Object.fromEntries(shown.map(([y, r]) => [y, r.with])), complementSmall)
    .map((s) => [s.name, s.patients]));
  const periods = shown.map(([year, r]) => {
    const n = r.with === 0 ? 0 : split.get(year);
    return { year, recorded: r.recorded, patients: n, share: n === null ? null : n / r.recorded };
  });
  // Change from the calendar year before, only where both shares are shown.
  for (const p of periods) {
    const before = periods.find((x) => Number(x.year) === Number(p.year) - 1);
    p.change = before && before.share !== null && p.share !== null ? p.share - before.share : null;
  }
  const complete = periods.every((p) => p.patients !== null)
    && all.every(([, r]) => r.recorded >= SMALL || r.with === 0);
  const table = (field) => {
    if (!complete) return null;
    const names = [...new Set(shown.flatMap(([, r]) => Object.keys(r[field])))].sort();
    const rows = shown.map(([year, r]) => ({ year, ...Object.fromEntries(names.map((n) => [n, r[field][n] ?? 0])) }));
    return rows.every((row) => names.every((n) => row[n] === 0 || row[n] >= SMALL)) ? rows : null;
  };
  return { periods, leftOut: all.length - shown.length, bySex: table('sex'), byAge: table('age') };
}

module.exports = { startPeriods, addPeriods, periodsOf };
