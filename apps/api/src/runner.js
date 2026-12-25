const { setImmediate: yieldTurn } = require('node:timers/promises');
const { agentStep } = require('./agent-loop.js');
const { agentRunJob } = require('./agent-run.js');
const { aiAssessmentJob } = require('./ai-assess.js');
const { aiQuestionJob } = require('./ai-question.js');
const { aiSummaryJob } = require('./ai-summary.js');
const { aiTriageJob } = require('./ai-triage.js');
const { aiTestJob } = require('./ai-settings.js');
const { carePathJob } = require('./care-path.js');
const { comparisonJob } = require('./cohort-comparison.js');
const { coOccurrenceJob, timingJob, compareJob, sequenceJob, journeyJob, recurrenceJob, encounterJob, communityJob, survivalJob, strataJob, similarJob, linkChecksJob, stabilityJob } = require('./co-occurrence.js');
const { importJob } = require('./import.js');
const { labSpreadJob, labScatterJob } = require('./lab-spread.js');
const { labDetailJob, labGroupsJob } = require('./lab-detail.js');
const { patternEvidenceJob, patternShownJob, patternNextJob, patternPatientsJob } = require('./pattern-evidence.js');
const { patternBranchesJob } = require('./pattern-branches.js');
const { patternDiscoverJob } = require('./pattern-discover.js');
const { patternGroupsJob } = require('./pattern-groups.js');
const { populationPairsJob } = require('./population-pairs.js');
const { populationBurdenJob } = require('./population-burden.js');
const { populationLabsJob } = require('./population-labs.js');
const { populationCoverageJob } = require('./population-coverage.js');
const { populationOverviewJob } = require('./population-overview.js');
const { populationGroupsJob } = require('./population-groups.js');
const { populationElementJob } = require('./population-element.js');
const { feasibilityJob } = require('./research.js');
const { researchRunJob } = require('./research-run.js');
const { surveillanceJob } = require('./surveillance.js');
const { similarGroupJob } = require('./similar-group.js');
const { journeyBuildJob } = require('./journey-build.js');
const { journeyTracksJob } = require('./journey-tracks.js');
const { journeyChecksJob } = require('./journey-checks.js');
const { journeyChatJob } = require('./journey-chat.js');
const { methodJob } = require('./method-routes.js');
const { claimJob, failJob, finishJob, recoverStale, setProgress, stopJob } = require('./jobs.js');
const { hold } = require('./reveal-hold.js');

// A job kind is a number of chunks. Each chunk must finish well within STALE_SECONDS.
// A job that is recovered starts again from the first chunk.

const STALE_SECONDS = 300;

// Harmless job used to check the runner: counts its own chunks.
const testJob = {
  total: (p) => {
    const n = p?.chunks ?? 5;
    if (!Number.isInteger(n) || n < 1 || n > 1000) throw new Error('chunks must be 1 to 1000');
    return n;
  },
  chunk: async (_i, _p, soFar) => (soFar ?? 0) + 1,
  result: (soFar) => ({ counted: soFar }),
};

const { oddRecordsJob } = require('./odd-records.js');

const handlers = {
  test: testJob, import: importJob, 'population-pairs': populationPairsJob, 'population-overview': populationOverviewJob, 'population-groups': populationGroupsJob, 'population-element': populationElementJob, 'population-burden': populationBurdenJob, 'population-labs': populationLabsJob, 'population-coverage': populationCoverageJob, 'similar-group': similarGroupJob, 'pattern-evidence': patternEvidenceJob, 'pattern-shown': patternShownJob,
  'pattern-next': patternNextJob, 'pattern-patients': patternPatientsJob, 'pattern-groups': patternGroupsJob, 'pattern-branches': patternBranchesJob, 'pattern-discover': patternDiscoverJob,
  'co-occurrence': coOccurrenceJob, timing: timingJob, compare: compareJob, sequences: sequenceJob, 'medication-journey': journeyJob, recurrence: recurrenceJob, encounters: encounterJob, communities: communityJob, 'lab-detail': labDetailJob, 'lab-groups': labGroupsJob, 'lab-spread': labSpreadJob, 'lab-scatter': labScatterJob, survival: survivalJob, strata: strataJob, similar: similarJob, 'link-checks': linkChecksJob, stability: stabilityJob,
  method: methodJob, 'odd-records': oddRecordsJob,
  'research-feasibility': feasibilityJob, 'research-run': researchRunJob,
  'cohort-comparison': comparisonJob,
  'care-path': carePathJob,
  surveillance: surveillanceJob,
  'agent-run': agentRunJob(agentStep()),
  'ai-test': aiTestJob(),
  'ai-assessment': aiAssessmentJob(),
  'ai-triage': aiTriageJob(),
  'ai-question': aiQuestionJob(),
  'ai-summary': aiSummaryJob(),
  'ai-journey': journeyBuildJob(),
  'ai-journey-chat': journeyChatJob(),
  'journey-checks': journeyChecksJob,
  'ai-tracks': journeyTracksJob(),
};

// Runs one queued job to its end. False if there was none.
async function runOne(db, kinds = handlers) {
  await recoverStale(db, STALE_SECONDS);
  const job = await claimJob(db);
  if (!job) return false;
  try {
    if (!Object.hasOwn(kinds, job.kind)) throw new Error(`Unknown job kind: ${job.kind}`);
    const handler = kinds[job.kind];
    const total = handler.total(job.params);
    let soFar;
    for (let done = 0; ; done++) {
      const state = await setProgress(db, job, done, total);
      if (state === 'lost') return true;
      if (state === 'cancel') {
        await stopJob(db, job);
        return true;
      }
      if (done === total) break;
      soFar = await handler.chunk(done, job.params, soFar, db);
      await yieldTurn(); // let requests through between chunks
    }
    const result = handler.result(soFar, job.params);
    if (handler.store) await handler.store(db, job, result); // a job that keeps its result somewhere lasting
    // Held before the job reads as done, so it is there when asked for. handler.shown gives the unmasked form.
    if (job.params.reveal === true && handler.shown) hold(job.id, job.owner, handler.shown(soFar, job.params));
    await finishJob(db, job, result);
  } catch (error) {
    // The detail goes to the server log only; it could quote data.
    console.error(`Job ${job.id} failed: ${error.message}`);
    await failJob(db, job, error.safe ? error.message : 'The job failed');
  }
  return true;
}

// Works through the queue, one job at a time. Returns a function that stops it.
function startRunner(db, idleMs = 1000) {
  let stopped = false;
  let timer;
  const tick = async () => {
    let worked = false;
    try {
      worked = await runOne(db);
    } catch (error) {
      console.error(`Job runner: ${error.message}`);
    }
    if (!stopped) timer = setTimeout(tick, worked ? 0 : idleMs);
  };
  void tick();
  return () => {
    stopped = true;
    clearTimeout(timer);
  };
}

module.exports = { testJob, handlers, runOne, startRunner };
