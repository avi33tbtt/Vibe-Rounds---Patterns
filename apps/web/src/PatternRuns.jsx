import { useEffect, useState } from 'react';
import { call } from './api.js';
import { Load } from './Load.jsx';

const percent = (x) => `${(x * 100).toFixed(1)}%`;

// The six outcome states stay apart, hidden cells stay "<5", and the limits go with every result (ND-18, ND-2).
export function RunResult({ run }) {
  const { result } = run;
  return (
    <section>
      <h4>Run {run.id}: version {run.version}, batch {run.batch}, {String(run.createdAt).slice(0, 10)}</h4>
      <p>Patients with A: {result.patientsWithA}.{' '}
        {result.share === null ? 'Share with B after A is hidden.'
          : `B after A: ${percent(result.share)} (95% interval ${percent(result.interval.low)} to ${percent(result.interval.high)}).`}</p>
      <div className="scroll"><table>
        <thead><tr><th>Outcome</th><th className="num">Patients</th></tr></thead>
        <tbody>{Object.entries(result.counts).map(([state, n]) => (
          <tr key={state}><td>{state}</td><td className="num">{n}</td></tr>
        ))}</tbody>
      </table></div>
      {result.someHidden && <p className="quiet">Some counts are hidden so that no group under 5 can be worked out.</p>}
      <ul className="quiet">{result.limits.map((limit) => <li key={limit}>{limit}</li>)}</ul>
    </section>
  );
}

// Starts a run of one version on the chosen batch and lists every earlier run, newest first.
export default function PatternRuns({ batch, pattern, versions }) {
  const [version, setVersion] = useState(versions.at(-1));
  const [id, setId] = useState();
  const [job, setJob] = useState();
  const [open, setOpen] = useState(false);
  const [finished, setFinished] = useState(0);
  const [error, setError] = useState('');
  const running = !error && !!id && (!job || job.state === 'queued' || job.state === 'running');
  const fail = (failure) => setError(failure.message);
  const start = () => {
    setError('');
    setJob(undefined);
    setId(undefined);
    setOpen(true);
    call(`/api/patterns/${pattern}/versions/${version}/runs`, { batch }).then((r) => setId(r.job), fail);
  };
  // Asks about the job once a second until it ends.
  useEffect(() => {
    if (!running) return undefined;
    const timer = window.setTimeout(() => call(`/api/jobs/${id}`).then((next) => {
      setJob(next);
      if (next.state === 'done') setFinished((n) => n + 1);
    }, fail), 1000);
    return () => window.clearTimeout(timer);
  }, [id, job, running]);

  return (
    <>
      <p>
        <label>Version{' '}
          <select value={version} onChange={(e) => setVersion(Number(e.target.value))}>
            {versions.map((v) => <option key={v} value={v}>{v}</option>)}
          </select>
        </label>{' '}
        <button type="button" onClick={start} disabled={running}>Run on this batch</button>{' '}
        <button type="button" onClick={() => setOpen(!open)} aria-expanded={open}>{open ? 'Hide runs' : 'Show runs'}</button>
      </p>
      {running && (
        <p role="status">
          Running{job?.total ? `: part ${job.progress} of ${job.total}` : ''}.{' '}
          <button type="button" onClick={() => call(`/api/jobs/${id}/cancel`, {}).catch(fail)}>Cancel</button>
        </p>
      )}
      {error && <p className="warn" role="alert">{error}. Run again to retry.</p>}
      {job?.state === 'failed' && <p className="warn" role="alert">The run failed. Run again to retry.</p>}
      {job?.state === 'cancelled' && <p>The run was cancelled. Nothing was stored.</p>}
      {open && (
        <Load path={`/api/patterns/${pattern}/runs?finished=${finished}`}>{({ runs }) => (
          runs.length ? runs.map((run) => <RunResult key={run.id} run={run} />) : <p>No runs yet.</p>
        )}</Load>
      )}
    </>
  );
}
