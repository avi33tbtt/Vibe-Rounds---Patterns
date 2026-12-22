// Conditions and findings by age band and by sex (row P12.17a), for one batch: the numbers behind heatmaps.
const { readDemographics, readElements } = require('./elements.js');
const { GROUPS, groupsOf } = require('./pattern-groups.js');
const { splitOf } = require('./population-overview.js');
const { addConditions, conditionsOf } = require('./population-conditions.js');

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

// params: { batch, patients }. Only tallies are kept between chunks, and the stored result is masked (ND-2).
const populationGroupsJob = {
  total: (p) => Math.max(1, Math.ceil(p.patients / PER_CHUNK)),
  chunk: async (index, p, soFar, db) => {
    const state = soFar ?? { sizes: { age: zeroes('age'), sex: zeroes('sex') }, found: {}, pairs: {}, years: {} };
    const { rows } = await db.query(
      'SELECT DISTINCT patient_id FROM element_record WHERE batch_id = $1 ORDER BY patient_id LIMIT $2 OFFSET $3',
      [p.batch, PER_CHUNK, index * PER_CHUNK]);
    const ids = rows.map((r) => r.patient_id);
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
