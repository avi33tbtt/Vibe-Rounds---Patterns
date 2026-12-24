// Two labs against each other as a grid of patient counts, never one dot per patient (ND-2, ND-6). Each axis
// is cut at the 20th, 40th, 60th and 80th percentiles. A pair of units gets its own grid.
const { LEAST, at, sorted, binOf } = require('./spread.js');

const startScatter = () => ({ pairs: {} });
const median = (rows) => at(sorted(rows.map((r) => r.value)), 0.5);

// byPatient: Map(patient -> rows of { system, code, value, unit }). A patient counts only with both labs.
function addScatter(state, byPatient, x, y) {
  for (const rows of byPatient.values()) {
    const [xs, ys] = [x, y].map((lab) => Map.groupBy(
      rows.filter((r) => r.system === lab.system && r.code === lab.code), (r) => r.unit ?? ''));
    for (const [xUnit, xRows] of xs) {
      for (const [yUnit, yRows] of ys) (state.pairs[JSON.stringify([xUnit, yUnit])] ??= []).push([median(xRows), median(yRows)]);
    }
  }
  return state;
}

// Cells of 1 to 4 are hidden. A row or column total can be roughly worked out from the cuts, so a line with a
// hidden cell needs at least two, adding up to 5 or more. Otherwise its next smallest is hidden too.
function maskGrid(grid) {
  const hidden = grid.map((row) => row.map((n) => n > 0 && n < 5));
  const lines = [...grid.map((row, r) => row.map((_, c) => [r, c])), ...grid[0].map((_, c) => grid.map((__, r) => [r, c]))];
  for (let changed = true; changed;) {
    changed = false;
    for (const line of lines) {
      const sum = line.reduce((n, [r, c]) => n + (hidden[r][c] ? grid[r][c] : 0), 0);
      const size = ([r, c]) => grid[r][c] || Infinity; // a zero cell is taken only when nothing else is left
      const next = line.filter(([r, c]) => !hidden[r][c]).sort((a, b) => size(a) - size(b))[0];
      const count = line.filter(([r, c]) => hidden[r][c]).length;
      if (count > 0 && (count < 2 || sum < 5) && next) {
        hidden[next[0]][next[1]] = true;
        changed = true;
      }
    }
  }
  return grid.map((row, r) => row.map((n, c) => (hidden[r][c] ? null : n)));
}

const cuts = (values) => [...new Set([0.2, 0.4, 0.6, 0.8].map((p) => at(sorted(values), p)))];

// open: small cells kept, for the owner who asked (ND-57).
function finishScatter({ pairs }, open = false) {
  const found = Object.entries(pairs).sort(([a], [b]) => a.localeCompare(b));
  const shown = found.filter(([, v]) => v.length >= LEAST).map(([id, values]) => {
    const [xUnit, yUnit] = JSON.parse(id).map((u) => u || null);
    const [xEdges, yEdges] = [0, 1].map((i) => cuts(values.map((v) => v[i])));
    const grid = Array.from({ length: yEdges.length + 1 }, () => Array(xEdges.length + 1).fill(0));
    for (const [a, b] of values) grid[binOf(yEdges, b)][binOf(xEdges, a)] += 1;
    return { xUnit, yUnit, patients: values.length, xEdges, yEdges, grid: open ? grid : maskGrid(grid) };
  });
  return { grids: shown, hidden: found.length - shown.length };
}

module.exports = { startScatter, addScatter, maskGrid, finishScatter };
