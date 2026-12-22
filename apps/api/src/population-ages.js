// Age by sex, and the age at which each condition was first recorded (row P15.1). Part of the overview job.
const { ageAt } = require('../../../packages/core/elements/strata.js');
const { readPatientResources } = require('./elements.js');

const SMALL = 5;
const MOST = 20; // conditions listed, a demo value (ND-6)
// Finer than the heatmap bands, and cut at the same 40 and 65, so the two views do not split each other.
const BANDS = [['under 30', 0], ['30 to 39', 30], ['40 to 49', 40], ['50 to 64', 50], ['65 to 74', 65], ['75 and over', 75]];
const NAMES = [...BANDS.map(([name]) => name), 'unknown'];
const GROUPS = [NAMES.slice(0, 2), NAMES.slice(2, 4), NAMES.slice(4, 6), ['unknown']];

const bandOf = (age) => (age === null ? 'unknown' : BANDS.findLast(([, from]) => age >= from)[0]);
const add = (tally, key) => { tally[key] = (tally[key] ?? 0) + 1; };

// people: Map(patient -> { sex, age }) as the overview reads them.
async function addAges(state, db, batch, people) {
  const ids = [...people.keys()];
  for (const { sex, age } of people.values()) add(state.ageSex[sex] ??= {}, bandOf(age));
  const births = await readPatientResources(db, batch, ids);
  const { rows } = await db.query(
    `SELECT patient_id AS id, system, code,
       CASE WHEN bool_and(time_start IS NOT NULL AND length(time_start) >= 10)
         THEN min(time_start COLLATE "C") END AS first
     FROM element_record WHERE batch_id = $1 AND patient_id = ANY($2) AND resource_type = 'Condition' AND code IS NOT NULL
     GROUP BY patient_id, system, code`, [batch, ids]);
  // An undated record could be the first one, so the age is then unknown (ND-17).
  for (const { id, system, code, first } of rows) {
    add(state.firsts[JSON.stringify([system, code])] ??= {}, bandOf(ageAt(births.get(id)?.birth, first)));
  }
}

// ND-2: within a sex, what is left after the shown bands is 0 or 5 or more, both overall and inside each of the
// wider groups, whose totals other views can give away.
function maskBands(counts, splitOf) {
  const forced = GROUPS.flatMap((names) => splitOf(Object.fromEntries(names.map((n) => [n, counts[n] ?? 0])))
    .filter((r) => r.patients === null).map((r) => r.name));
  const ordered = Object.fromEntries(NAMES.map((n) => [n, counts[n] ?? 0]));
  return splitOf(ordered, forced);
}

// elements: from the one meaning layer, for names (ND-13).
function agesOf({ ageSex, firsts }, elements, splitOf) {
  const sexes = Object.keys(ageSex).sort().map((sex) => ({ sex, bands: maskBands(ageSex[sex], splitOf) }));
  const names = new Map(elements.map((e) => [JSON.stringify([e.system, e.code]), e.meaning]));
  const conditions = Object.entries(firsts)
    .map(([key, counts]) => ({ key, counts, patients: Object.values(counts).reduce((sum, n) => sum + n, 0) }))
    .filter((c) => c.patients >= SMALL).sort((x, y) => y.patients - x.patients || (x.key < y.key ? -1 : 1)).slice(0, MOST)
    .map(({ key, counts, patients }) => {
      const [system, code] = JSON.parse(key);
      return { system, code, meaning: names.get(key) ?? null, patients, bands: maskBands(counts, splitOf) };
    });
  return { bands: NAMES, sexes, conditions };
}

module.exports = { addAges, agesOf };
