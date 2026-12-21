import { useState } from 'react';
import { call } from './api.js';
import { RunResult } from './PatternRuns.jsx';

const DECISIONS = ['verified', 'rejected', 'needs investigation'];

// Earlier decisions stay listed; the three statuses are shown apart, never combined (ND-3, ND-4).
export function ReviewList({ reviews }) {
  if (!reviews.length) return <p className="quiet">No reviews of this version yet.</p>;
  return (
    <ul>{reviews.map((r) => (
      <li key={r.id}>
        Run {r.runId}, {String(r.createdAt).slice(0, 10)}, {r.reviewer}. Human: <strong>{r.human}</strong>.{' '}
        Statistical: {r.statistical}. AI assessment: {r.ai}.{r.note && ` Note: ${r.note}`}
      </li>
    ))}</ul>
  );
}

// The run and its limits are above the decision, so nobody decides without them (ND-18).
export function ReviewForm({ run, onDecide, error }) {
  const submit = (event) => {
    event.preventDefault();
    const { decision, note } = Object.fromEntries(new window.FormData(event.target));
    onDecide({ run: run.id, decision, note });
  };
  return (
    <>
      <RunResult run={run} />
      <form className="sign-in" onSubmit={submit}>
        <label>Decision<select name="decision" required defaultValue="">
          <option value="" disabled>Choose one</option>
          {DECISIONS.map((d) => <option key={d} value={d}>{d}</option>)}
        </select></label>
        <label>Note (no patient details)<input name="note" maxLength="500" /></label>
        <button>Save decision for run {run.id}</button>
        {error && <p className="warn" role="alert">{error}</p>}
      </form>
    </>
  );
}

// One run at a time. onSaved reloads the history so the label updates.
export default function Review({ pattern, run, onSaved }) {
  const [error, setError] = useState('');
  const decide = (body) => {
    setError('');
    call(`/api/patterns/${pattern}/versions/${run.version}/reviews`, body).then(onSaved, (failure) => setError(failure.message));
  };
  return <ReviewForm run={run} onDecide={decide} error={error} />;
}
