// One filter for the Population tab (row P15.7): patients of one sex, age band, year or element. A filter picks
// patients, and all their records are then counted.
const { readDemographics } = require('./elements.js');
const { countEveryone } = require('./population-coverage.js');
const { splitOf } = require('./population-overview.js');

const SMALL = 5;
const VALUES = { sex: ['female', 'male', 'other', 'unknown'], age: ['under 40', '40 to 64', '65 and over', 'unknown'] };
const UNSAFE = 'This filter cannot be shown: the group, or the rest of the batch, could be fewer than 5 patients';

// The filter as asked, with only the fields it needs. null for none; throws for anything else.
function cleanFilter(filter) {
  if (filter === undefined || filter === null) return null;
  const { by, value, system, code } = filter;
  if (Object.hasOwn(VALUES, by) && VALUES[by].includes(value)) return { by, value };
  if (by === 'year' && typeof value === 'string' && /^\d{4}$/.test(value)) return { by, value };
  if (by === 'element' && typeof system === 'string' && typeof code === 'string') return { by, system, code };
  throw new Error('Filter by sex, age, year or element');
}

// ND-2: the group, and what is left of the whole, must not be 1 to 4. For sex and age the other groups must not
// give a small one away either, so the chosen group has to be one that a split would show.
function safe(filter, ids, chosen, people) {
  const n = ids.filter((id) => chosen.has(id)).length;
  if (n < SMALL || (ids.length - n > 0 && ids.length - n < SMALL)) return false;
  if (!people) return true;
  const tally = {};
  for (const id of ids) {
    const group = people.get(id)[filter.by === 'sex' ? 'sex' : 'ageBand'];
    tally[group] = (tally[group] ?? 0) + 1;
  }
  return splitOf(tally).find((g) => g.name === filter.value).patients !== null;
}

// { ids, withRecords }: the chosen patients of everyone, and those of them who have a record. null if unsafe.
async function selectPatients(db, batchId, filter) {
  const holders = (await db.query(
    'SELECT DISTINCT patient_id AS id FROM element_record WHERE batch_id = $1 ORDER BY 1', [batchId])).rows.map((r) => r.id);
  const everyone = await countEveryone(db, batchId, true);
  let people = null;
  let chosen;
  if (Object.hasOwn(VALUES, filter.by)) {
    people = await readDemographics(db, batchId, everyone);
    const field = filter.by === 'sex' ? 'sex' : 'ageBand';
    chosen = new Set(everyone.filter((id) => people.get(id)[field] === filter.value));
  } else {
    const [where, values] = filter.by === 'year'
      ? ['left(time_start, 4) = $2', [filter.value]] : ['system = $2 AND code = $3', [filter.system, filter.code]];
    const { rows } = await db.query(
      `SELECT DISTINCT patient_id AS id FROM element_record WHERE batch_id = $1 AND ${where}`, [batchId, ...values]);
    chosen = new Set(rows.map((r) => r.id));
  }
  if (!safe(filter, holders, chosen, people) || !safe(filter, everyone, chosen, people)) return null;
  return { ids: everyone.filter((id) => chosen.has(id)), withRecords: holders.filter((id) => chosen.has(id)) };
}

module.exports = { cleanFilter, selectPatients, UNSAFE };
