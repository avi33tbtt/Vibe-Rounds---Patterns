// Condition by condition and condition by year (row P12.17b). Part of the population-groups job.
const { splitOf } = require('./population-overview.js');

const SMALL = 5;
const MOST = 20; // conditions compared, a demo value for a readable heatmap (ND-6)

const few = (n) => n > 0 && n < SMALL;
const add = (tally, key) => { tally[key] = (tally[key] ?? 0) + 1; };

// Tallies, for these patients, each pair of conditions and each year a condition was recorded in.
async function addConditions(state, db, batch, ids) {
  const { rows } = await db.query(
    `SELECT DISTINCT patient_id AS id, system, code,
       CASE WHEN length(time_start) >= 4 THEN left(time_start, 4) ELSE 'unknown' END AS year
     FROM element_record
     WHERE batch_id = $1 AND patient_id = ANY($2) AND resource_type = 'Condition' AND code IS NOT NULL`, [batch, ids]);
  for (const mine of Map.groupBy(rows, (r) => r.id).values()) {
    const keys = [...new Set(mine.map((r) => `${r.system}|${r.code}`))].sort();
    for (const [i, a] of keys.entries()) for (const b of keys.slice(i + 1)) add(state.pairs, JSON.stringify([a, b]));
    for (const r of mine) add(state.years[`${r.system}|${r.code}`] ??= {}, r.year);
  }
}

// ND-2, for the most common listed conditions. rows: the masked table's rows, most patients first, each 5 or more.
// A pair is shown only when both, each one without the other, and neither are each 0 or 5 or more, and both is
// not 0. A year is hidden when it, or those without it, number 1 to 4, and more with it as for any split.
function conditionsOf({ pairs, years }, rows, patients) {
  const list = rows.filter((r) => r.kind === 'diagnosis').slice(0, MOST)
    .map(({ system, code, meaning, patients: n }) => ({ system, code, meaning, patients: n }));
  const keys = list.map((c) => `${c.system}|${c.code}`);
  const both = (i, j) => {
    if (i === j) return list[i].patients;
    const n = pairs[JSON.stringify([keys[i], keys[j]].sort())] ?? 0;
    const [a, b] = [list[i].patients, list[j].patients];
    return n < SMALL || few(a - n) || few(b - n) || few(patients - a - b + n) ? null : n;
  };
  const columns = [...new Set(keys.flatMap((k) => Object.keys(years[k])))].sort();
  return {
    list,
    pairs: list.map((_, i) => list.map((__, j) => both(i, j))),
    years: {
      columns,
      rows: list.map((c, i) => {
        const counts = years[keys[i]];
        const forced = columns.filter((y) => few(c.patients - (counts[y] ?? 0)));
        const split = new Map(splitOf(counts, forced).map((x) => [x.name, x.patients]));
        return columns.map((y) => (split.has(y) ? split.get(y) : 0));
      }),
    },
  };
}

module.exports = { addConditions, conditionsOf };
