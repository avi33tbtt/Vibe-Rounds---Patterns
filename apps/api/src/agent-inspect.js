// The first step of every agent run (row P17.5, ND-47): what the batch holds. The app does it without a model, with
// the same analyses as the tabs, and keeps only what a model may read (ND-2).
const { planOperation } = require('../../../packages/core/agent/operations.js');
const { viewElements, viewQuality, viewRun } = require('../../../packages/core/agent/view.js');
const { readElements } = require('./elements.js');
const { readQuality } = require('./quality.js');
const { researchParams } = require('./research.js');
const { researchRunJob } = require('./research-run.js');

// A step counts the whole batch inside one chunk of the agent job, so it says it is alive between its own chunks.
const beat = (db, run) => db.query(
  `UPDATE job SET heartbeat_at = now() WHERE state = 'running' AND id = (SELECT job_id FROM agent_run WHERE id = $1)`, [run]);

// One research run of the plan, worked through to its result. It is not stored as a research run.
async function workThrough(db, run, { template, elements }) {
  const params = await researchParams(db, run.batch, { template, elements }, run.owner);
  let soFar;
  for (let index = 0; index < researchRunJob.total(params); index += 1) {
    soFar = await researchRunJob.chunk(index, params, soFar, db);
    await beat(db, run.id);
  }
  return researchRunJob.result(soFar, params);
}

const namesOf = (elements) => new Map(elements.filter((e) => e.identified).map((e) => [`${e.system}|${e.code}`, e.meaning]));

// run: { id, owner, batch }. Returns the step to store.
async function inspectStep(db, run) {
  const elements = await readElements(db, run.batch);
  const names = namesOf(elements);
  const [planned] = planOperation({ operation: 'population', arguments: {} }, elements).runs;
  const population = viewRun(await workThrough(db, run, planned), names, []);
  // A batch too small to analyse says nothing more about itself.
  const view = population.withheld ? { population } : {
    population, ...viewElements(elements, names), quality: viewQuality(await readQuality(db, run.batch)),
  };
  return { outcome: 'done', operation: 'inspect', arguments: {}, reason: 'Every run starts by looking at the batch', view, calls: 0 };
}

module.exports = { inspectStep, workThrough, namesOf };
