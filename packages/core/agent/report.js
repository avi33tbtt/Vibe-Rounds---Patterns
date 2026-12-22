// One agent run as a Markdown report (row P17.13, ND-47): method, every step tried, discoveries, dead ends and
// limits. Written from the stored views only, which are already masked, so it holds no count the model did not
// get and no patient id. The model's words are marked as unverified.
const { clean, section } = require('../research/report.js');
const { LIMITS } = require('./loop.js');
const { checksOf, rank, tried, RANKING } = require('./checks.js');

const asked = (args) => clean(JSON.stringify(args ?? {}));

// The result of an operation step, group by group.
const groups = (view) => (view?.runs ?? []).flatMap((run, i) => {
  const { steps = [], ...counts } = run;
  return ['', `#### Group ${i + 1}`, '', ...section(counts, ''),
    ...steps.flatMap(({ operation, ...result }) => section(result, clean(operation)))];
});

function stepLines(step, dead) {
  const head = step.outcome === 'finished' ? 'Ended' : clean(step.operation ?? 'reply not usable');
  return ['', `### Step ${step.number}: ${head} (${step.outcome}${dead ? ', dead end' : ''})`, '',
    ...(step.outcome === 'refused' ? [`- Nothing ran: ${clean(step.reason)}`] : [
      `- Arguments: ${asked(step.arguments)}`,
      ...(step.reason ? [`- ${step.calls ? 'Model’s reason, unverified' : 'Reason'}: ${clean(step.reason)}`] : []),
      ...(step.view?.questions ?? []).map((q) => `- Question proposed by the model, unverified: ${clean(q)}`),
      ...groups(step.view),
    ])];
}

// run: { id, batch, objective, provider, model, createdAt, followRun, followNumber }. steps: as stored.
// discoveries: { number, fromStep, question, note, status, result }.
function agentReportOf({ run, state, steps, discoveries }) {
  const count = tried(steps);
  const used = new Set(discoveries.map((d) => d.fromStep));
  const dead = (s) => s.outcome === 'done' && !used.has(s.number)
    && !['inspect', 'propose', 'save_discovery'].includes(s.operation);
  return [
    `# Agent run ${run.id}`, '', clean(run.objective), '', 'Synthetic data only. Not for clinical use.', '',
    `- Batch ${clean(run.batch)}, started ${clean(run.createdAt)}, state: ${clean(state ?? 'no longer kept')}`,
    `- Model: ${clean(run.model)} (${clean(run.provider)})`,
    ...(run.followRun ? [`- Follows up the discovery of run ${run.followRun}, step ${run.followNumber}`] : []),
    '', '## Method', '',
    `- The model picked each step from a fixed list, at most ${LIMITS.operations} operations and ${LIMITS.calls} model calls.`,
    '- The app computed every number, with the analyses the tabs use. The model saw masked results only.',
    `- Tried: ${count.ran} operations that ran, ${count.deadEnds} dead ends, ${count.refused} refused.`,
    '- A dead end is an operation that ran and that no saved discovery rests on.',
    '', '## Discoveries', '', discoveries.length ? RANKING : 'None saved.',
    ...rank(discoveries.map((d) => ({ ...d, run: run.id }))).flatMap((d) => ['', `### ${clean(d.question)}`, '',
      `- Status, set by a person: ${d.status}. Rests on step ${d.fromStep}.`,
      `- Model’s note, unverified: ${clean(d.note)}`,
      ...checksOf(d.result).checks.map((c) => `- ${c.name}: ${c.state}. ${clean(c.detail)}`)]),
    '', '## Every step', ...steps.flatMap((s) => stepLines(s, dead(s))),
    '', '## Limits', '',
    '- Many looks find chance links. A result on the batch it was found in is not a test.',
    '- Groups under 5 patients are hidden. – means hidden or not recorded.',
    '- A missing record is not a negative finding.',
    '- Recorded together or in order is not cause. No statistical test or clinical claim is made.', '',
  ].join('\n');
}

module.exports = { agentReportOf };
