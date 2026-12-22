import { Load } from './Load.jsx';
import { BurdenView } from './PopulationBurden.jsx';
import { CoverageView } from './PopulationCoverage.jsx';
import { DetailView } from './ElementDetail.jsx';
import { FeasibilityView } from './ResearchSetup.jsx';
import { ChainList } from './Discover.jsx';
import { JourneyView } from './Journeys.jsx';
import { PairCounts } from './PopulationPairs.jsx';
import { HeatmapsView } from './PopulationHeatmaps.jsx';
import { LabSummaryView } from './PopulationLabs.jsx';
import { OverviewView } from './PopulationOverview.jsx';
import { TrendView } from './TrendView.jsx';
import { CarePathView } from './CarePathView.jsx';
import { ComparisonView } from './ComparisonView.jsx';
import { OutcomesView } from './OutcomesView.jsx';
import { codeText } from './words.js';

// op -> [title, view]. The views are the ones the tabs use, so the same figure reads the same way.
// A run only lists what was found; a chain is opened as a pattern from the Patterns tab.
const Chains = ({ result }) => <ChainList result={result} />;
const Pairs = ({ result }) => <PairCounts pairs={result.pairs} />;
const STEPS = {
  overview: ['Population overview', OverviewView], coverage: ['Data coverage', CoverageView],
  burden: ['Disease burden', BurdenView], labs: ['Lab summary', LabSummaryView],
  heatmaps: ['Heatmaps', HeatmapsView], element: ['Element detail', DetailView],
  sequences: ['Frequent chains', Chains], pairs: ['Treatment pairs', Pairs], journey: ['Medication journey', JourneyView],
  outcomes: ['Recorded outcomes', OutcomesView],
  comparison: ['Two groups side by side', ComparisonView],
  pathways: ['Order of tests and treatments', CarePathView],
  surveillance: ['Trend by year', TrendView],
};

export function criteriaOf({ cohort, elements, parameters }) {
  const slots = (names) => names.map((n) => `${n} (${codeText(elements[n])})`).join(', ');
  return [
    cohort.include.length > 0 && `Must have recorded: ${slots(cohort.include)}`,
    cohort.exclude.length > 0 && `Must not have recorded: ${slots(cohort.exclude)}`,
    cohort.age && `Age ${cohort.age.min} to ${cohort.age.max}, at the latest record`,
    cohort.sex && `Sex: ${cohort.sex.join(', ')}`,
    cohort.dates && `Records dated ${cohort.dates.from ?? 'from the start'} to ${cohort.dates.to ?? 'the end'}`,
    `Follow-up counted as long enough from ${parameters.minFollowUpDays} days`,
  ].filter(Boolean);
}

// One run: what was asked, who was counted, what is missing, each step and the limits (row P16.7).
export function RunView({ result }) {
  const { template, feasibility, steps, limits, cohort } = result;
  return (
    <>
      <p>Template {template.id}, version {template.version}. Batch {result.batch}.</p>
      {result.includes?.length > 0 && <p>Includes: {result.includes.map((i) => `${i.id} v${i.version}`).join(', ')}.</p>}
      <h3>Cohort criteria</h3>
      <ul>{criteriaOf(result).map((line) => <li key={line}>{line}</li>)}</ul>
      <h3>Who is counted, and what is missing</h3>
      <FeasibilityView result={feasibility} />
      {steps.map((step, i) => {
        const [title, View] = STEPS[step.op] ?? [step.op, null];
        return (
          <section key={i}>
            <h3>Step {i + 1}: {title}{step.slot && ` (${step.slot})`}</h3>
            <p className="quiet">Counts are patients, among the eligible who have a record. Missing is not negative.</p>
            {View && <View result={step.result} />}
          </section>
        );
      })}
      <h3>Method and limits</h3>
      <ul>
        {limits.map((l) => <li key={l}>{l}</li>)}
        <li>Each step uses the analysis the tabs use, over the eligible patients only.</li>
        {cohort.dates && <li>The dates choose who is eligible. The steps then count all of their records.</li>}
        <li>Groups under 5 patients are hidden. Records show order, not cause.</li>
      </ul>
    </>
  );
}

export function PastRuns({ batch }) {
  return (
    <Load path={`/api/batches/${batch}/research/runs`}>{({ runs }) => (runs.length ? runs.map((run) => (
      <details key={run.id}>
        <summary>{run.templateId} version {run.templateVersion}, {run.createdAt.slice(0, 16).replace('T', ' ')}</summary>
        <p><a href={`/api/batches/${batch}/research/runs/${run.id}/report`} download>Download report</a></p>
        <RunView result={run.result} />
      </details>
    )) : <p>No stored runs yet.</p>)}</Load>
  );
}
