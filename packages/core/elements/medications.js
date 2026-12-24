// First medication recorded and the next new one (plan section 11). Days come from the first day-dated record
// of each medication, and every step names its date kind (ND-5). Same day is one step. A patient with any
// medication whose day is unknown is counted as unknown, never guessed (ND-17).
const KINDS = ['effective', 'recorded'];
const GAPS = ['under30', 'under365', 'more'];

const startJourneys = () => ({ any: 0, paths: new Map() });

// byPatient: Map(patient -> medication rows of { system, code, timeKind, start }).
function addJourneys(state, byPatient) {
  for (const rows of byPatient.values()) {
    if (!rows.length) continue;
    state.any += 1;
    const firsts = [...Map.groupBy(rows, (r) => `${r.system}|${r.code}`)].sort(([a], [b]) => a.localeCompare(b))
      .map(([, mine]) => {
        const dated = mine.filter((r) => r.start?.length >= 10);
        const found = KINDS.map((kind) => dated.find((r) => r.timeKind === kind)).find(Boolean);
        return found && { system: found.system, code: found.code, kind: found.timeKind, day: found.start.slice(0, 10) };
      });
    let path = null;
    let band;
    if (firsts.every(Boolean)) {
      const [first, next] = [...Map.groupBy(firsts.sort((a, b) => a.day.localeCompare(b.day)), (f) => f.day).values()];
      const step = (found) => found.map(({ system, code, kind }) => ({ system, code, kind }));
      path = { first: step(first), next: next ? step(next) : null };
      if (next) {
        const days = (Date.parse(next[0].day) - Date.parse(first[0].day)) / 86400000;
        band = days < 30 ? 'under30' : days < 365 ? 'under365' : 'more';
      }
    }
    const id = JSON.stringify(path);
    const row = state.paths.get(id) ?? { path, patients: 0, gaps: { under30: 0, under365: 0, more: 0 } };
    row.patients += 1;
    if (band) row.gaps[band] += 1;
    state.paths.set(id, row);
  }
  return state;
}

// Rows of 1 to 4 patients are left out. If those add up to under 5, the next smallest goes too, so the total
// cannot give them away. Time bands of a row are hidden together if any holds 1 to 4 (ND-2).
// open keeps every row and band, for the owner's own session only (ND-57).
function finishJourneys({ any, paths }, open) {
  if (!open && any < 5) return { any: '<5', paths: [], unordered: null, hidden: 0 };
  const all = [...paths].sort(([a, x], [b, y]) => x.patients - y.patients || a.localeCompare(b));
  let cut = open ? 0 : all.filter(([, r]) => r.patients < 5).length;
  const sum = () => all.slice(0, cut).reduce((n, [, r]) => n + r.patients, 0);
  while (cut > 0 && cut < all.length && sum() < 5) cut += 1;
  const shown = all.slice(cut).reverse().map(([, r]) => r);
  const loose = shown.find((r) => r.path === null);
  return {
    any,
    paths: shown.filter((r) => r.path).map(({ path, patients, gaps }) => ({
      ...path, patients, gaps: !path.next || (!open && GAPS.some((g) => gaps[g] > 0 && gaps[g] < 5)) ? null : gaps,
    })),
    unordered: paths.has('null') ? loose?.patients ?? null : 0,
    hidden: cut,
  };
}

module.exports = { startJourneys, addJourneys, finishJourneys };
