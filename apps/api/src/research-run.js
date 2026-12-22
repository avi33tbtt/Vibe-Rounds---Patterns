// Runs a template as a job (row P16.4): first the cohort, then each step with the analysis the app already has,
// over the eligible patients only. params: as made by researchParams.
const { startFeasibility, addFeasibility, feasibilityOf } = require('./research.js');
const { carePathJob } = require('./care-path.js');
const { comparisonJob } = require('./cohort-comparison.js');
const { journeyJob } = require('./co-occurrence.js');
const { surveillanceJob } = require('./surveillance.js');
const { outcomesJob } = require('./outcomes-run.js');
const { patternDiscoverJob } = require('./pattern-discover.js');
const { populationPairsJob } = require('./population-pairs.js');
const { populationBurdenJob } = require('./population-burden.js');
const { populationCoverageJob } = require('./population-coverage.js');
const { populationElementJob } = require('./population-element.js');
const { populationGroupsJob } = require('./population-groups.js');
const { populationLabsJob } = require('./population-labs.js');
const { populationOverviewJob } = require('./population-overview.js');

const STEPS = {
  coverage: populationCoverageJob, overview: populationOverviewJob, burden: populationBurdenJob,
  labs: populationLabsJob, heatmaps: populationGroupsJob, element: populationElementJob,
  sequences: patternDiscoverJob, pairs: populationPairsJob, journey: journeyJob, outcomes: outcomesJob,
  comparison: comparisonJob, pathways: carePathJob, surveillance: surveillanceJob,
};
const PER_CHUNK = 50;
const slices = (p) => Math.max(1, Math.ceil(p.everyone.length / PER_CHUNK));

// The chunks a step needs at most: as if every patient were eligible.
const room = (p, { op }) => STEPS[op].total({ patients: p.everyone.length });

// The step a chunk belongs to, and which of its parts it is.
function placeOf(p, index) {
  let part = index - slices(p);
  for (const [number, step] of p.template.steps.entries()) {
    if (part < room(p, step)) return { number, part };
    part -= room(p, step);
  }
  throw new Error('No such chunk');
}

// An outcome that is also a group element would be true by definition, so it is left out.
function comparisonParams(elements, slot) {
  const { groupA: a, groupB: b, [slot]: outcome } = elements;
  const same = (x) => x.system === outcome.system && x.code === outcome.code;
  return { a, b, outcome: same(a) || same(b) ? undefined : outcome };
}

const researchRunJob = {
  // One pass over everyone for the cohort, then room for each step.
  total: (p) => p.template.steps.reduce((sum, step) => sum + room(p, step), slices(p)),
  chunk: async (index, p, soFar, db) => {
    const state = soFar ?? { found: startFeasibility(), current: undefined, results: [] };
    if (index < slices(p)) {
      await addFeasibility(state.found, db, p, index);
      return state;
    }
    // A cohort that cannot be shown is not analysed (ND-2).
    if (!feasibilityOf(state.found).runnable) return state;
    const { number, part } = placeOf(p, index);
    const { op, slot } = p.template.steps[number];
    const handler = STEPS[op];
    const ids = op === 'coverage' ? state.found.cohort.ids : state.found.holders;
    const params = {
      batch: p.batch, patients: ids.length, ids, windowDays: p.template.parameters.windowDays, ...(slot && p.elements[slot]),
      // For outcomes: the index element and the follow-up asked for.
      index: p.elements[p.template.cohort.include[0]], minFollowUpDays: p.template.parameters.minFollowUpDays,
      ...(op === 'comparison' && comparisonParams(p.elements, slot)),
    };
    const parts = handler.total(params);
    if (part >= parts) return state;
    state.current = await handler.chunk(part, params, state.current, db);
    if (part === parts - 1) {
      state.results[number] = { op, ...(slot && { slot }), result: handler.result(state.current, params) };
      state.current = undefined;
    }
    return state;
  },
  result: (state, p) => ({
    batch: p.batch, template: { id: p.template.id, version: p.template.version }, includes: p.includes,
    parameters: p.template.parameters, cohort: p.template.cohort, elements: p.elements, limits: p.template.limits,
    feasibility: feasibilityOf(state.found), steps: state.results,
  }),
  // Added once, and only while this worker still holds the job. A restarted job finds its run already stored.
  store: async (db, job, result) => {
    const { template, elements, batch } = job.params;
    const { rowCount } = await db.query(
      `INSERT INTO research_run (owner, batch_id, job_id, template_id, template_version, template, elements, result)
       SELECT owner, $3, id, $4, $5, $6, $7, $8 FROM job WHERE id = $1 AND attempt = $2 AND state = 'running'
       ON CONFLICT (job_id) DO NOTHING`,
      [job.id, job.attempt, batch, template.id, template.version, JSON.stringify(template), JSON.stringify(elements),
        JSON.stringify(result)]);
    if (rowCount === 1) return;
    const { rows } = await db.query('SELECT 1 FROM research_run WHERE job_id = $1', [job.id]);
    if (!rows.length) throw new Error('The run could not be stored');
  },
};

module.exports = { researchRunJob };
