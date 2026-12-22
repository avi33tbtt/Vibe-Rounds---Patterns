import { useState } from 'react';
import { call } from './api.js';
import { Load } from './Load.jsx';
import { definitionFrom } from './Patterns.jsx';
import { RunResult } from './PatternRuns.jsx';
import { termText } from './words.js';

const key = (e) => `${e.system}|${e.code}`;
const percent = (x) => `${(x * 100).toFixed(1)}%`;
const question = ({ a, b, windowDays }) => `After ${termText(a)}, was ${termText(b)} recorded within ${windowDays} days?`;

async function finish(job) {
  for (;;) {
    const { state } = await call(`/api/jobs/${job}`);
    if (state === 'done') return;
    if (state === 'failed' || state === 'cancelled') throw new Error(`The run ${state}`);
    await new Promise((resolve) => window.setTimeout(resolve, 1000));
  }
}

// Saves the question as a pattern, runs it, then shows its report. The report has its own address.
export function Question({ batch, elements }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const submit = async (event) => {
    event.preventDefault();
    const form = new window.FormData(event.target);
    const days = form.get('days');
    const picked = [form.get('a'), form.get('b')];
    const definition = definitionFrom(picked.map((value) => ({ picks: [value], window: '' })), days, days);
    setBusy(true);
    setError('');
    try {
      const name = [...event.target.querySelectorAll('select')].map((s) => s.selectedOptions[0].text).join(' then ');
      const { id, version } = await call('/api/patterns', { name: name.slice(0, 120), definition });
      const { job } = await call(`/api/patterns/${id}/versions/${version}/runs`, { batch });
      await finish(job);
      location.hash = `/${batch}/ask/${id}`;
    } catch (failure) {
      setError(failure.message);
      setBusy(false);
    }
  };
  const pick = (name, text) => (
    <label>{text}
      <select name={name} defaultValue="" required>
        <option value="">Choose a condition, medicine or test</option>
        {elements.filter((e) => e.code).map((e) => <option key={key(e)} value={key(e)}>{termText(e)}</option>)}
      </select>
    </label>
  );
  return (
    <form className="sign-in card" onSubmit={submit}>
      <h2>1. Ask your question</h2>
      {pick('a', 'For patients with')}
      {pick('b', 'was this recorded next')}
      <label>within how many days?<input name="days" type="number" min="1" max="36500" defaultValue="90" required /></label>
      <p className="quiet">“Not recorded” is only said for patients followed at least this long.</p>
      <button disabled={busy}>{busy ? 'Running…' : 'Get the answer'}</button>
      {error && <p className="warn" role="alert">{error}</p>}
    </form>
  );
}

export function Report({ batch, history }) {
  const run = history.runs.find((r) => String(r.batch) === String(batch));
  if (!run) return <p>No result for this question on this batch. <a href={`#/${batch}/ask`}>Ask a question</a></p>;
  const { result } = run;
  const d = result.definition;
  const label = history.labels.find((l) => l.version === run.version)?.label;
  const reviews = history.reviews.filter((r) => r.runId === run.id);
  return (
    <>
      <section className="card">
        <h2>{question(d)}</h2>
        <p className="totals">{result.share === null ? 'The share is hidden because a group is under 5.'
          : `${percent(result.share)} of patients with the first had it recorded next (95% interval ${percent(result.interval.low)} to ${percent(result.interval.high)}).`}</p>
        <p className="quiet">Synthetic data only. Not for clinical use.</p>
      </section>
      <RunResult run={run} />
      <section className="card">
        <h2>Review: {label}</h2>
        {reviews.length
          ? <ul>{reviews.map((r) => <li key={r.id}>{r.human} by {r.reviewer}, {String(r.createdAt).slice(0, 10)}{r.note && `: ${r.note}`}</li>)}</ul>
          : <p>No review of this result yet. A reviewer other than the author records it in the <a href={`#/${batch}/registry`}>Registry</a>.</p>}
      </section>
      <p className="noprint">
        <button type="button" className="primary" onClick={() => window.print()}>Print or save as PDF</button>{' '}
        <a href={`#/${batch}/ask`}>Ask another question</a>
      </p>
    </>
  );
}

export default function Guide({ batch, pattern }) {
  if (pattern) {
    return <Load key={pattern} path={`/api/patterns/${Number(pattern)}/reviews`}>{(history) => <Report batch={batch} history={history} />}</Load>;
  }
  return <Load path={`/api/batches/${batch}/elements`}>{({ elements }) => <Question batch={batch} elements={elements} />}</Load>;
}
