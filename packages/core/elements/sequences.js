// Which of a few chosen elements patients have together, and in what order (plan section 11). Order uses the
// first day-dated record of one time kind per element, and every step names its kind (ND-5). Same day is one
// step. A patient whose order cannot be told is counted as such, never guessed (ND-17).
const keyOf = ({ system, code }) => `${system}|${code}`;
// Demo rule (ND-6): the kind used when a patient has more than one for an element.
const KINDS = ['onset', 'effective', 'encounter', 'recorded'];

// paths: Map(set id -> Map(path id -> patients)); an unknown order is the path null.
const startSequences = () => ({ any: 0, sets: new Map(), paths: new Map(), moves: new Map() });
const bump = (map, value) => {
  const id = JSON.stringify(value);
  map.set(id, (map.get(id) ?? 0) + 1);
};

// present: Map(patient -> rows of { system, code }). dated: Map(patient -> rows with timeKind and start).
// chosen: the elements; a step refers to them by position.
function addSequences(state, present, dated, chosen) {
  const keys = chosen.map(keyOf);
  for (const [patient, rows] of present) {
    const has = keys.map((k, i) => (rows.some((r) => keyOf(r) === k) ? i : null)).filter((i) => i !== null);
    if (!has.length) continue;
    state.any += 1;
    bump(state.sets, has);
    const id = JSON.stringify(has);
    const mine = state.paths.get(id) ?? state.paths.set(id, new Map()).get(id);
    const firsts = has.map((i) => {
      const mine = (dated.get(patient) ?? []).filter((r) => keyOf(r) === keys[i] && r.start?.length >= 10);
      const found = KINDS.map((kind) => mine.find((r) => r.timeKind === kind)).find(Boolean);
      return found && { element: i, kind: found.timeKind, day: found.start.slice(0, 10) };
    });
    if (firsts.some((f) => !f)) {
      bump(mine, null);
      continue;
    }
    const days = Map.groupBy(firsts.sort((a, b) => a.day.localeCompare(b.day) || a.element - b.element), (f) => f.day);
    const steps = [...days.values()];
    bump(mine, steps.map((step) => step.map(({ element, kind }) => ({ element, kind }))));
    addMoves(state.moves, steps);
  }
  return state;
}

const GAPS = ['under30', 'under365', 'more'];

// From each element of a step to each element of the next one, with the days between (demo bands, ND-6).
function addMoves(moves, steps) {
  for (let i = 1; i < steps.length; i++) {
    const days = (Date.parse(steps[i][0].day) - Date.parse(steps[i - 1][0].day)) / 86400000;
    const band = days < 30 ? 'under30' : days < 365 ? 'under365' : 'more';
    for (const a of steps[i - 1]) {
      for (const b of steps[i]) {
        const move = [{ element: a.element, kind: a.kind }, { element: b.element, kind: b.kind }];
        const id = JSON.stringify(move);
        const row = moves.get(id) ?? { move, patients: 0, gaps: { under30: 0, under365: 0, more: 0 } };
        row.patients += 1;
        row.gaps[band] += 1;
        moves.set(id, row);
      }
    }
  }
}

// A move is shown only if it cannot reveal a hidden path: what the shown paths do not explain is 0 or 5 and more.
function finishMoves(moves, paths) {
  const same = (x, y) => x.element === y.element && x.kind === y.kind;
  const explained = ([a, b]) => paths.reduce((n, { of, patients }) => n
    + (of.some((step, i) => step.some((s) => same(s, a)) && of[i + 1]?.some((s) => same(s, b))) ? patients : 0), 0);
  const safe = [...moves.values()].filter((m) => {
    const rest = m.patients - explained(m.move);
    return m.patients >= 5 && (rest === 0 || rest >= 5);
  });
  return safe.map(({ move, patients, gaps }) => ({
    move, patients, gaps: GAPS.some((g) => gaps[g] > 0 && gaps[g] < 5) ? null : gaps,
  }));
}

// Groups of 1 to 4 patients are left out. If those left out add up to under 5, the next smallest goes too, so
// the total cannot give them away (ND-2).
function suppress(map) {
  const all = [...map].sort(([a, x], [b, y]) => x - y || a.localeCompare(b));
  let cut = all.filter(([, n]) => n < 5).length;
  const sum = () => all.slice(0, cut).reduce((total, [, n]) => total + n, 0);
  while (cut > 0 && cut < all.length && sum() < 5) cut += 1;
  const shown = all.slice(cut).reverse().map(([id, patients]) => ({ of: JSON.parse(id), patients }));
  return { shown, hidden: cut };
}

// Paths are hidden within their own overlap group, so a group's total less its shown paths is never 1 to 4.
function finishSequences({ any, sets, paths, moves }) {
  if (any < 5) return { any: '<5', moves: [], unordered: null, sets: { shown: [], hidden: 0 }, paths: { shown: [], hidden: 0 } };
  const groups = [...paths.values()].map((map) => ({ map, ...suppress(map) }));
  const shown = groups.flatMap((g) => g.shown);
  const loose = groups.filter((g) => g.map.has('null'));
  const found = loose.map((g) => g.shown.find((p) => p.of === null));
  return {
    any,
    moves: finishMoves(moves, shown.filter((p) => p.of !== null)),
    unordered: found.every(Boolean) ? found.reduce((n, p) => n + p.patients, 0) : null,
    sets: suppress(sets),
    paths: {
      shown: shown.filter((p) => p.of !== null).sort((a, b) => b.patients - a.patients),
      hidden: groups.reduce((n, g) => n + g.hidden, 0),
    },
  };
}

// For the owner's own screen only (ND-57): every group, with those the masked result hides marked.
function openSequences(state) {
  const { any, sets, paths, moves } = state;
  const masked = finishSequences(state);
  const mark = (rows, kept, id) => {
    const seen = new Set(kept.map(id));
    return rows.map((r) => (seen.has(id(r)) ? r : { ...r, small: true }));
  };
  const all = (map) => [...map].sort(([a, x], [b, y]) => y - x || a.localeCompare(b))
    .map(([id, patients]) => ({ of: JSON.parse(id), patients }));
  const ofId = (r) => JSON.stringify(r.of);
  const every = [...paths.values()].flatMap(all);
  const unordered = every.filter((p) => p.of === null).reduce((n, p) => n + p.patients, 0);
  const maskedMoves = new Map(masked.moves.map((m) => [JSON.stringify(m.move), m]));
  return {
    open: true,
    any,
    moves: [...moves.values()].map((m) => {
      const kept = maskedMoves.get(JSON.stringify(m.move));
      return { ...m, ...((!kept || !kept.gaps) && { small: true }) };
    }),
    unordered,
    sets: { shown: mark(all(sets), masked.sets.shown, ofId), hidden: 0 },
    paths: {
      shown: mark(every.filter((p) => p.of !== null).sort((a, b) => b.patients - a.patients), masked.paths.shown, ofId),
      hidden: 0,
    },
  };
}

module.exports = { startSequences, addSequences, finishSequences, openSequences };
