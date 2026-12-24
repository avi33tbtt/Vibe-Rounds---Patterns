// Conditions and findings by age band and by sex (row P12.17a), for one batch: the numbers behind heatmaps.
const { readDemographics, readElements } = require('./elements.js');
const { GROUPS, groupsOf } = require('./pattern-groups.js');
const { splitOf } = require('./population-overview.js');
const { addConditions, conditionsOf } = require('./population-conditions.js');

const { sliceOf } = require('./population-slice.js');

const PER_CHUNK = 50;
const SMALL = 5;
const BY = ['age', 'sex'];
const fieldOf = { age: 'ageBand', sex: 'sex' };

// Diagnosis: a condition record. Finding: an observation with no number. The same rule as Insights, per patient.
async function readFound(db, batch, ids) {
  const { rows } = await db.query(
    `SELECT patient_id AS id, system, code,
       CASE WHEN bool_or(resource_type = 'Condition') THEN 'diagnosis'
         WHEN bool_or(resource_type = 'Observation')
           AND NOT coalesce(bool_or(content ? 'valueQuantity' OR content ? 'valueInteger'), false) THEN 'finding'
       END AS kind
     FROM element_record WHERE batch_id = $1 AND patient_id = ANY($2) AND code IS NOT NULL
     GROUP BY patient_id, system, code`, [batch, ids]);
  return rows.filter((r) => r.kind);
}

// ND-2. A column whose size is hidden has its cells hidden too, or a share would give the size back. Elements
// under 5 patients are not listed. Each cell then follows the rule for groups of one chain.
function tableOf({ sizes, found }, names) {
  const columns = Object.fromEntries(BY.map((by) => [by, splitOf(sizes[by])]));
  const rows = Object.values(found).filter((r) => r.patients >= SMALL)
    .sort((x, y) => y.patients - x.patients || (`${x.system}|${x.code}` < `${y.system}|${y.code}` ? -1 : 1))
    .map(({ system, code, kind, patients, cells }) => ({
      system, code, kind, patients, meaning: names.get(`${system}|${code}`) ?? null,
      ...Object.fromEntries(BY.map((by) => [by, groupsOf(
        Object.fromEntries(columns[by].map(({ name }) => [name, { patients: sizes[by][name], completed: cells[by][name] ?? 0 }])),
        columns[by].filter((c) => c.patients === null).map((c) => c.name),
      ).map((g) => ({ name: g.name, patients: g.completed, share: g.share }))])),
    }));
  return { columns, rows };
}

const add = (tally, key) => { tally[key] = (tally[key] ?? 0) + 1; };
const zeroes = (by) => Object.fromEntries(GROUPS[by].map((name) => [name, 0]));

// The same heatmaps for the owner who asked (ND-57): every element, true counts. Columns of 1 to 4 patients are
// marked here; a cell of 1 to 4 is marked by the screen from its number. Held in memory only.
const MOST_CONDITIONS = 20; // as in the masked view (ND-6)
const mark = (row) => ({ ...row, ...(row.patients > 0 && row.patients < SMALL && { small: true }) });
const byCount = (x, y) => y.patients - x.patients || `${x.system}|${x.code}`.localeCompare(`${y.system}|${y.code}`);

function openTableOf({ sizes, found, pairs, years, names }, patients) {
  const named = new Map(names);
  const meaningOf = ({ system, code }) => named.get(`${system}|${code}`) ?? null;
  const columns = Object.fromEntries(BY.map((by) => [by,
    Object.entries(sizes[by]).filter(([, n]) => n).map(([name, n]) => mark({ name, patients: n }))]));
  const rows = Object.values(found).sort(byCount).map((r) => ({
    system: r.system, code: r.code, kind: r.kind, patients: r.patients, meaning: meaningOf(r),
    ...Object.fromEntries(BY.map((by) => [by, columns[by].map(({ name, patients: of }) => {
      const n = r.cells[by][name] ?? 0;
      return mark({ name, patients: n, share: n / of });
    })])),
  }));
  const list = rows.filter((r) => r.kind === 'diagnosis').slice(0, MOST_CONDITIONS)
    .map(({ system, code, meaning, patients: n }) => mark({ system, code, meaning, patients: n }));
  const keys = list.map((c) => `${c.system}|${c.code}`);
  const span = [...new Set(keys.flatMap((k) => Object.keys(years[k])))].sort();
  const conditions = {
    list,
    pairs: keys.map((a, i) => keys.map((b, j) => (i === j ? list[i].patients : pairs[JSON.stringify([a, b].sort())] ?? 0))),
    years: { columns: span, rows: keys.map((k) => span.map((y) => years[k][y] ?? 0)) },
  };
  return { columns, rows, conditions: patients ? conditions : null };
}

// params: { batch, patients }. Only tallies are kept between chunks, and the stored result is masked (ND-2).
const populationGroupsJob = {
  shown: (state, p) => ({ batch: p.batch, ...openTableOf(state, p.patients) }),
  total: (p) => Math.max(1, Math.ceil(p.patients / PER_CHUNK)),
  chunk: async (index, p, soFar, db) => {
    const state = soFar ?? { sizes: { age: zeroes('age'), sex: zeroes('sex') }, found: {}, pairs: {}, years: {} };
    const ids = await sliceOf(db, p, index, PER_CHUNK);
    const people = await readDemographics(db, p.batch, ids);
    for (const id of ids) for (const by of BY) add(state.sizes[by], people.get(id)[fieldOf[by]]);
    for (const { id, system, code, kind } of await readFound(db, p.batch, ids)) {
      const row = state.found[`${kind}|${system}|${code}`] ??= { system, code, kind, patients: 0, cells: { age: {}, sex: {} } };
      row.patients += 1;
      for (const by of BY) add(row.cells[by], people.get(id)[fieldOf[by]]);
    }
    await addConditions(state, db, p.batch, ids);
    // Names come from the one meaning layer (ND-13), once, at the end.
    if (index === populationGroupsJob.total(p) - 1) {
      state.names = (await readElements(db, p.batch)).map((e) => [`${e.system}|${e.code}`, e.meaning]);
    }
    return state;
  },
  result: (state, p) => {
    if (p.patients < SMALL) return { batch: p.batch, columns: { age: [], sex: [] }, rows: [], conditions: null };
    const table = tableOf(state, new Map(state.names));
    return { batch: p.batch, ...table, conditions: conditionsOf(state, table.rows, p.patients) };
  },
};

module.exports = { populationGroupsJob, readFound, tableOf };
