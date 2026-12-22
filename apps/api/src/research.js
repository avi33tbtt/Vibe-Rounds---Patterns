// Feasibility of a research template on one batch (row P16.3): eligible patients, coverage and follow-up.
const { startCohort, addToCohort, followUpOf } = require('../../../packages/core/research/cohort.js');
const { expandPathway } = require('../../../packages/core/research/pathway.js');
const { templateFinder } = require('./research-templates.js');
const { cleanTemplate } = require('../../../packages/core/research/template.js');
const { readDemographics, readElements } = require('./elements.js');
const { countEveryone, coverageOf } = require('./population-coverage.js');
const { splitOf } = require('./population-overview.js');

const PER_CHUNK = 50;
const SMALL = 5;
const total = (p) => Math.max(1, Math.ceil(p.everyone.length / PER_CHUNK));

// The job params for a request, or throws with what is wrong. elements: { slot: { system, code } }, every slot.
async function researchParams(db, batch, body, owner) {
  const { template, includes } = expandPathway(cleanTemplate(body?.template), await templateFinder(db, owner));
  const known = await readElements(db, batch);
  const elements = Object.fromEntries(template.slots.map(({ name }) => {
    const { system, code } = body.elements?.[name] ?? {};
    if (!known.some((e) => e.system === system && e.code === code)) {
      throw new Error(`Pick an element of this batch for ${name}`);
    }
    return [name, { system, code }];
  }));
  return { batch, template, includes, elements, everyone: await countEveryone(db, batch, true) };
}

const startFeasibility = () => ({
  cohort: startCohort(), gaps: { all: 0, none: 0, diagnoses: 0, labs: 0, dates: 0 },
  followUp: { enough: 0, short: 0, unknown: 0 },
  holders: [], // eligible patients with a record
});

// One slice of everyone: who is eligible, and what the eligible ones have.
async function addFeasibility(state, db, p, index) {
  const ids = p.everyone.slice(index * PER_CHUNK, (index + 1) * PER_CHUNK);
  const { rows } = await db.query(
    `SELECT patient_id AS id, system, code, time_start AS start, resource_type AS type,
       content->'valueQuantity'->>'value' IS NOT NULL AS numeric
     FROM element_record WHERE batch_id = $1 AND patient_id = ANY($2)`, [p.batch, ids]);
  const records = Map.groupBy(rows, (r) => r.id);
  const people = await readDemographics(db, p.batch, ids);
  for (const id of ids) {
    const mine = records.get(id) ?? [];
    const before = state.cohort.ids.length;
    const { sex, age } = people.get(id);
    addToCohort(state.cohort, p.template.cohort, p.elements, [{ id, sex, age, records: mine }]);
    if (state.cohort.ids.length === before) continue;
    state.gaps.all += 1;
    if (mine.length) state.holders.push(id);
    else state.gaps.none += 1;
    if (!mine.some((r) => r.type === 'Condition')) state.gaps.diagnoses += 1;
    if (!mine.some((r) => r.type === 'Observation' && r.numeric)) state.gaps.labs += 1;
    if (!mine.some((r) => r.start)) state.gaps.dates += 1;
    state.followUp[followUpOf(mine, p.template.parameters.minFollowUpDays)] += 1;
  }
  return state;
}

// ND-2. A cohort, or the rest of the batch, of 1 to 4 patients cannot be analysed: comparing would give them away.
function feasibilityOf({ cohort, gaps, followUp }) {
  const rest = cohort.patients - cohort.ids.length;
  // 1 to 4 eligible with no record are left out of the number, or the steps' counts would give them away.
  const eligible = cohort.ids.length - (gaps.none < SMALL ? gaps.none : 0);
  if (eligible < SMALL) return { eligible: '<5', runnable: false };
  if (rest > 0 && rest < SMALL) return { eligible, of: null, runnable: false };
  return {
    eligible, of: cohort.patients, runnable: true,
    left: splitOf(cohort.left), coverage: coverageOf(gaps).gaps, followUp: splitOf(followUp),
  };
}

const feasibilityJob = {
  total,
  chunk: async (index, p, soFar, db) => addFeasibility(soFar ?? startFeasibility(), db, p, index),
  result: (state, p) => ({ batch: p.batch, ...feasibilityOf(state) }),
};

module.exports = { researchParams, startFeasibility, addFeasibility, feasibilityOf, feasibilityJob };
