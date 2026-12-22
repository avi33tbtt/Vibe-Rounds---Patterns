import { useState } from 'react';
import AgenticLedger from './AgenticLedger.jsx';
import AgenticRun from './AgenticRun.jsx';
import { call } from './api.js';
import { Load } from './Load.jsx';

// What is sent, the limits and the confirmation come before a run starts (row P17.9, ND-47). plan: from the server.
// follow: the discovery to look further into, or nothing.
export function AgenticStart({ plan, onStart, starting, follow, onDrop }) {
  const [objective, setObjective] = useState(follow ? `Follow up: ${follow.question}`.slice(0, 500) : plan.objective);
  const [agreed, setAgreed] = useState(false);
  const [mode, setMode] = useState('step');
  if (!plan.ready) {
    return <section><h2>AI is off or not set up</h2><p>An admin can change this under AI settings. Nothing is sent while it is off.</p></section>;
  }
  const submit = (event) => {
    event.preventDefault();
    onStart({ objective: objective.trim(), mode, confirm: { provider: plan.provider, model: plan.model },
      ...(follow && { followUp: { run: follow.run, number: follow.number } }) });
    setAgreed(false);
  };
  return (
    <section>
      <h2>{follow ? 'Follow up on a discovery' : 'Start a run'}</h2>
      {follow && (
        <p>Run {follow.run}, step {follow.number}: its question, note and masked result are sent too.{' '}
          <button type="button" onClick={onDrop}>Start a new run instead</button></p>
      )}
      <form onSubmit={submit}>
        <p><label>Objective<br />
          <textarea rows="3" maxLength="500" required value={objective} style={{ width: '100%', font: 'inherit' }}
            onChange={(e) => setObjective(e.target.value)} /></label></p>
        <h3>What is sent to {plan.model} ({plan.provider})</h3>
        <ul>{plan.sends.map((s) => <li key={s}>{s}</li>)}</ul>
        <p>Never sent: {plan.neverSends.join(', ').toLowerCase()}.</p>
        <h3>Limits and cost</h3>
        <p>At most {plan.limits.calls} model calls and {plan.limits.operations} operations. Each reply is at most
          1,500 tokens. Your provider bills the calls; the app has no price list, so it shows no amount.</p>
        <h3>How to run</h3>
        {[['step', 'Step by step: it stops after each step, and you press Next step'],
          ['auto', 'Automatic: it runs to the end by itself']].map(([value, text]) => (
          <p key={value}><label><input type="radio" name="mode" value={value} checked={mode === value}
            onChange={() => setMode(value)} />{' '}{text}</label></p>
        ))}
        <p><label><input type="checkbox" checked={agreed} onChange={(e) => setAgreed(e.target.checked)} />{' '}
          I confirm this run: the model picks each next step itself, within these limits.</label></p>
        <button className="primary" disabled={!agreed || starting || !objective.trim()}>{starting ? 'Starting…' : 'Start run'}</button>
      </form>
    </section>
  );
}

export default function Agentic({ batch }) {
  const [open, setOpen] = useState();
  const [made, setMade] = useState(0);
  const [starting, setStarting] = useState(false);
  const [error, setError] = useState('');
  const [follow, setFollow] = useState();
  const remove = (run) => {
    if (!window.confirm(`Delete run ${run.id}? Its discoveries are removed from this page too. This cannot be undone here.`)) return;
    setError('');
    call(`/api/agent-runs/${run.id}/delete`, {}).then(() => {
      setOpen((now) => (String(now) === String(run.id) ? undefined : now));
      setFollow((now) => (String(now?.run) === String(run.id) ? undefined : now));
      setMade((n) => n + 1);
    }, (failure) => setError(failure.message));
  };
  const followUp = (found) => { setFollow(found); window.scrollTo(0, 0); };
  const start = (body) => {
    setStarting(true);
    setError('');
    call(`/api/batches/${batch}/agent-runs`, body)
      .then((run) => { setOpen(run.id); setMade((n) => n + 1); setFollow(undefined); }, (failure) => setError(failure.message))
      .finally(() => setStarting(false));
  };
  return (
    <>
      <p className="quiet">The model decides what to look at; the app computes every number. This describes and explores
        these records. It gives no clinical evidence.</p>
      <Load path={`/api/batches/${batch}/agent-plan`}>{(plan) => (
        <AgenticStart key={follow ? `${follow.run}.${follow.number}` : 'new'} plan={plan} onStart={start} starting={starting}
          follow={follow} onDrop={() => setFollow(undefined)} />
      )}</Load>
      {error && <p className="warn" role="alert">{error}</p>}
      <Load path={`/api/batches/${batch}/elements`}>{({ elements }) => (open
        ? <AgenticRun key={open} id={open} names={new Map(elements.map((e) => [`${e.system}|${e.code}`, e.meaning]))} />
        : null)}</Load>
      <AgenticLedger batch={batch} made={made} onFollow={followUp} />
      <h2>Runs on this batch</h2>
      {error && <p className="warn" role="alert">{error}</p>}
      <Load path={`/api/batches/${batch}/agent-runs?made=${made}`}>{({ runs }) => (runs.length ? (
        <ul>{runs.map((run) => (
          <li key={run.id}>
            <button type="button" aria-pressed={String(open) === String(run.id)} onClick={() => setOpen(run.id)}>Run {run.id}</button>{' '}
            {run.objective} <small>{run.createdAt.slice(0, 16).replace('T', ' ')}</small>{' '}
            <button type="button" aria-label={`Delete run ${run.id}`} onClick={() => remove(run)}>Delete</button>
          </li>
        ))}</ul>
      ) : <p>No runs yet.</p>)}</Load>
    </>
  );
}
