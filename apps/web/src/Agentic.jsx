import { useState } from 'react';
import { call } from './api.js';
import { Load } from './Load.jsx';

// What is sent, the limits and the confirmation come before a run starts (row P17.9, ND-47). plan: from the server.
export function AgenticStart({ plan, onStart, starting }) {
  const [objective, setObjective] = useState(plan.objective);
  const [agreed, setAgreed] = useState(false);
  if (!plan.ready) {
    return <section><h2>AI is off or not set up</h2><p>An admin can change this under AI settings. Nothing is sent while it is off.</p></section>;
  }
  const submit = (event) => {
    event.preventDefault();
    onStart({ objective: objective.trim(), confirm: { provider: plan.provider, model: plan.model } });
    setAgreed(false);
  };
  return (
    <section>
      <h2>Start a run</h2>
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
        <p><label><input type="checkbox" checked={agreed} onChange={(e) => setAgreed(e.target.checked)} />{' '}
          I confirm this run: the model picks each next step itself, within these limits.</label></p>
        <button className="primary" disabled={!agreed || starting || !objective.trim()}>{starting ? 'Starting…' : 'Start run'}</button>
      </form>
    </section>
  );
}

export default function Agentic({ batch }) {
  const [started, setStarted] = useState();
  const [starting, setStarting] = useState(false);
  const [error, setError] = useState('');
  const start = (body) => {
    setStarting(true);
    setError('');
    call(`/api/batches/${batch}/agent-runs`, body)
      .then((made) => setStarted(made.id), (failure) => setError(failure.message))
      .finally(() => setStarting(false));
  };
  return (
    <>
      <p className="quiet">The model decides what to look at; the app computes every number. This describes and explores
        these records. It gives no clinical evidence.</p>
      <Load path={`/api/batches/${batch}/agent-plan`}>{(plan) => <AgenticStart plan={plan} onStart={start} starting={starting} />}</Load>
      {error && <p className="warn" role="alert">{error}</p>}
      {started && <p className="notice" role="status">Run {started} started.</p>}
    </>
  );
}
