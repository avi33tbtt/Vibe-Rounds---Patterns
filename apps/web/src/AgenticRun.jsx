import { useEffect, useState } from 'react';
import { call } from './api.js';
import { codeText, count } from './words.js';

const TITLES = {
  inspect: 'Looked at the batch', propose: 'Proposed questions', population: 'Population summary',
  elements: 'Listed elements', element: 'Element analysis', cohort: 'Cohort', compare: 'Compared with and without',
  sequences: 'Frequent chains', labs: 'Lab summary', save_discovery: 'Saved a discovery',
};
const STATES = {
  queued: 'Waiting to start', running: 'Running', done: 'Finished', failed: 'Failed', cancelled: 'Cancelled',
};
const going = (state) => state === 'queued' || state === 'running';

// The elements a step names, with the names the screen already uses.
function named(args, names) {
  const found = [args?.element, ...(args?.include ?? []), ...(args?.exclude ?? [])].filter(Boolean);
  return found.map((e) => `${names.get(`${e.system}|${e.code}`) ?? 'No name loaded'} (${codeText(e)})`).join(', ');
}

function Outcome({ step }) {
  if (step.outcome === 'refused') return <p className="warn">Refused, nothing ran: {step.reason}.</p>;
  if (step.operation === 'propose') return <ul>{step.view.questions.map((q) => <li key={q}>{q}</li>)}</ul>;
  if (step.operation === 'save_discovery') return <p>{step.arguments.question}</p>;
  if (step.view?.population) {
    const { patients } = step.view.population;
    return <p>{typeof patients === 'number' ? count(patients, 'patients') : `${patients} patients`}.</p>;
  }
  if (step.view?.elements) return <p>{count(step.view.elements.length, 'elements')} listed.</p>;
  return (step.view?.runs ?? []).map((r, i) => (
    <p key={i}>{r.withheld ? `Result withheld: ${r.withheld.toLowerCase()}.` : `${count(r.patients, 'patients')} counted.`}</p>
  ));
}

// One run, step by step (row P17.10). The model's words are marked as its own and unverified.
export function RunSteps({ run, names, onCancel, onResume }) {
  return (
    <section>
      <h2>Run {run.id}</h2>
      <p>{run.objective}</p>
      {!going(run.state) && <p><a href={`/api/agent-runs/${run.id}/report`} download>Download report</a></p>}
      <p role="status"><strong>{STATES[run.state] ?? 'No longer kept'}</strong>, {count(run.steps.length, 'steps')}.{' '}
        {going(run.state) && <button type="button" onClick={onCancel}>Cancel</button>}
        {(run.state === 'cancelled' || run.state === 'failed') && <button type="button" onClick={onResume}>Resume</button>}
      </p>
      {run.state === 'failed' && <p className="warn">Check that AI is on with {run.model}, then resume. Finished steps are kept.</p>}
      <ol>{run.steps.map((step) => (
        <li key={step.number} value={step.number}>
          <h3>{step.outcome === 'finished' ? 'Ended' : TITLES[step.operation] ?? 'Reply not usable'}</h3>
          {named(step.arguments, names) && <p>{named(step.arguments, names)}</p>}
          {step.outcome !== 'refused' && step.operation !== 'propose' && step.reason && (
            <p className="quiet">{step.calls ? 'Model’s reason, unverified: ' : ''}{step.reason}</p>
          )}
          {step.outcome !== 'finished' && <Outcome step={step} />}
        </li>
      ))}</ol>
    </section>
  );
}

// Asks about the run every 1.5 seconds while it is going.
export default function AgenticRun({ id, names }) {
  const [run, setRun] = useState();
  const [error, setError] = useState('');
  const [asked, setAsked] = useState(0);
  useEffect(() => {
    let current = true;
    let timer;
    const look = () => call(`/api/agent-runs/${id}`).then((next) => {
      if (!current) return;
      setRun(next);
      setError('');
      if (going(next.state)) timer = window.setTimeout(look, 1500);
    }, (failure) => current && setError(failure.message));
    look();
    return () => { current = false; window.clearTimeout(timer); };
  }, [id, asked]);
  const act = (what) => call(`/api/agent-runs/${id}/${what}`, {})
    .catch((failure) => setError(failure.message)).finally(() => setAsked((n) => n + 1));

  return (
    <>
      {error && <p className="warn" role="alert">{error}</p>}
      {run ? <RunSteps run={run} names={names} onCancel={() => act('cancel')} onResume={() => act('resume')} />
        : !error && <p className="quiet">Loading…</p>}
    </>
  );
}
