import { useEffect, useState } from 'react';
import { Evidence } from './AgenticLedger.jsx';
import { call } from './api.js';
import { codeText, count } from './words.js';

const TITLES = {
  inspect: 'Looked at the batch', propose: 'Proposed questions', population: 'Population summary',
  elements: 'Listed elements', element: 'Element analysis', cohort: 'Cohort', compare: 'Compared with and without',
  sequences: 'Frequent chains', labs: 'Lab summary', save_discovery: 'Saved a discovery',
};
const STATES = {
  queued: 'Waiting to start', running: 'Running', paused: 'Paused', done: 'Finished', failed: 'Failed', cancelled: 'Cancelled',
};
const going = (state) => state === 'queued' || state === 'running';
const stopped = (state) => ['paused', 'cancelled', 'failed'].includes(state);

// Stop while going; one step or all the rest while stopped.
function Controls({ state, onCancel, onNext, onAuto }) {
  if (going(state)) return <button type="button" onClick={onCancel}>Stop</button>;
  if (!stopped(state)) return null;
  return (
    <>
      <button type="button" className="primary" onClick={onNext}>Next step</button>{' '}
      <button type="button" onClick={onAuto}>Run the rest automatically</button>
    </>
  );
}

// The elements a step names, with the names the screen already uses.
function named(args, names) {
  const found = [args?.element, ...(args?.include ?? []), ...(args?.exclude ?? [])].filter(Boolean);
  return found.map((e) => `${names.get(`${e.system}|${e.code}`) ?? 'No name loaded'} (${codeText(e)})`).join(', ');
}

function Outcome({ step }) {
  if (step.outcome === 'refused') return <p className="warn">Refused, nothing ran: {step.reason}.</p>;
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

// What the run ended with. A finish that cost a model call is the model's words; the others are the app's.
function Conclusion({ run, end, found }) {
  if (going(run.state)) return <p className="quiet">The run is still going.</p>;
  if (run.state === 'paused') return <p className="quiet">No conclusion yet: the run is paused.</p>;
  if (run.state !== 'done') return <p>No conclusion: the run did not finish.</p>;
  const counted = run.steps.filter((s) => s.outcome === 'done' && !['inspect', 'propose', 'save_discovery'].includes(s.operation));
  return (
    <>
      {end?.calls ? <p><span className="quiet">Model’s conclusion, unverified: </span>{end.reason}</p>
        : <p>{end ? `${end.reason}.` : 'The step limit was reached.'} The model gave no conclusion.</p>}
      <p>Analyses run: {counted.length}. Discoveries saved: {found}. These describe the records and are
        not clinical evidence.</p>
    </>
  );
}

// One run as plan, run steps, output and conclusion (row P17.10). The model's words are marked as its own and unverified.
export function RunSteps({ run, names, onCancel, onNext, onAuto }) {
  const controls = <Controls state={run.state} onCancel={onCancel} onNext={onNext} onAuto={onAuto} />;
  const questions = run.steps.find((s) => s.operation === 'propose' && s.outcome === 'done')?.view.questions;
  const end = run.steps.find((s) => s.outcome === 'finished');
  const taken = run.steps.filter((s) => s.outcome !== 'finished' && !(s.operation === 'propose' && s.outcome === 'done'));
  const saved = run.steps.filter((s) => s.operation === 'save_discovery' && s.outcome === 'done');
  return (
    <section>
      <h2>Run {run.id}</h2>
      {!going(run.state) && <p><a href={`/api/agent-runs/${run.id}/report`} download>Download report</a></p>}
      <p role="status"><strong>{STATES[run.state] ?? 'No longer kept'}</strong>, {count(run.steps.length, 'steps')}.{' '}
        {controls}
      </p>
      {run.state === 'failed' && <p className="warn">{run.error ?? 'The job failed'}. Check that AI is on with {run.model}, then press Next step. Finished steps are kept.</p>}

      <h3>1. Plan</h3>
      <p><strong>Objective:</strong> {run.objective}</p>
      {questions ? (
        <>
          <p className="quiet">Questions proposed by the model, unverified:</p>
          <ul>{questions.map((q) => <li key={q}>{q}</li>)}</ul>
        </>
      ) : <p className="quiet">No questions proposed{going(run.state) ? ' yet' : ''}.</p>}

      <h3>2. Run steps</h3>
      <ol>{taken.map((step) => (
        <li key={step.number} value={step.number}>
          <h4>{TITLES[step.operation] ?? 'Reply not usable'}</h4>
          {named(step.arguments, names) && <p>{named(step.arguments, names)}</p>}
          {step.outcome !== 'refused' && step.reason && (
            <p className="quiet">{step.calls ? 'Model’s reason, unverified: ' : ''}{step.reason}</p>
          )}
          <Outcome step={step} />
        </li>
      ))}</ol>
      {(going(run.state) || stopped(run.state)) && <p>{controls}</p>}

      <h3>3. Output</h3>
      {saved.length ? saved.map((step) => (
        <div key={step.number} className="card">
          <h4>{step.arguments.question}</h4>
          <p className="quiet">Model’s question and note, unverified: {step.arguments.note}</p>
          <Evidence result={run.steps.find((s) => s.number === step.arguments.step)?.view} />
        </div>
      )) : <p>No discoveries saved{going(run.state) ? ' yet' : ' in this run'}.</p>}

      <h3>4. Conclusion</h3>
      <Conclusion run={run} end={end} found={saved.length} />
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
  const act = (what, body = {}) => call(`/api/agent-runs/${id}/${what}`, body)
    .catch((failure) => setError(failure.message)).finally(() => setAsked((n) => n + 1));

  return (
    <>
      {error && <p className="warn" role="alert">{error}</p>}
      {run ? <RunSteps run={run} names={names} onCancel={() => act('cancel')} 
        onNext={() => act('resume', { step: true })} onAuto={() => act('resume')} />
        : !error && <p className="quiet">Loading…</p>}
    </>
  );
}
