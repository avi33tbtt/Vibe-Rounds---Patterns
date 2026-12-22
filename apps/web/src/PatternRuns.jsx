import { useEffect, useState } from 'react';
import { call } from './api.js';
import CompareRuns from './CompareRuns.jsx';
import { Load } from './Load.jsx';
import StepPatients from './StepPatients.jsx';
import { stepText } from './words.js';

// A chain stores the same six states as "A then B"; only the words differ.
const CHAIN_WORDS = {
  'B after A': 'whole chain completed', 'no B recorded': 'chain not completed', 'B before A': 'step 2 before step 1',
};
const percent = (x) => `${(x * 100).toFixed(1)}%`;

// Patients at each step (ND-2). A drop is worked out only between two counts that are shown.
function Funnel({ steps, absent = [], funnel, gaps }) {
  // What had to be absent before this row's step, and after it when it is the last.
  const without = (i) => [
    ...absent.filter((x) => x.after === i - 1).map((x) => ` (no ${stepText(x)} before it)`),
    ...(i === steps.length - 1 ? absent.filter((x) => x.after === i).map((x) => ` (and no ${stepText(x)} after it)`) : []),
  ].join('');
  const gap = (g) => (g ? `${g.median} (${g.q1} to ${g.q3})` : 'hidden');
  const count = (n) => n ?? 'hidden';
  const drop = (from, to) => {
    if (typeof from !== 'number' || typeof to !== 'number') return 'hidden';
    return from - to < 5 ? '<5' : from - to;
  };
  return (
    <>
      <div className="scroll"><table>
        <thead><tr>
          <th>Step</th><th className="num">Patients reaching it</th><th>Of step 1</th>
          <th className="num">Fewer than the step before</th>
          {gaps && <th className="num">Days from the step before: median (middle half)</th>}
        </tr></thead>
        <tbody>{steps.map((step, i) => (
          <tr key={i}>
            <td>{i + 1}. {stepText(step)}{without(i)}</td><td className="num">{count(funnel[i])}</td>
            <td>{typeof funnel[i] === 'number' && typeof funnel[0] === 'number'
              && <meter min="0" max={funnel[0]} value={funnel[i]} aria-label={`${funnel[i]} of ${funnel[0]}`} />}</td>
            <td className="num">{i ? drop(funnel[i - 1], funnel[i]) : ''}</td>
            {gaps && <td className="num">{i ? gap(gaps[i - 1]) : ''}</td>}
          </tr>
        ))}</tbody>
      </table></div>
      <p className="quiet">
        A patient not counted at the next step may have no record of it, too little follow-up, an unknown date,
        another order or an element that had to be absent. It does not mean the step did not happen.
        {gaps && ' Days cover only patients who reached the step, so they are no longer than the chosen window.'}
      </p>
    </>
  );
}

// The six outcome states stay apart, hidden cells stay "<5", and the limits go with every result (ND-18, ND-2).
export function RunResult({ run }) {
  const { result } = run;
  const chain = result.definition?.type === 'chain';
  const found = chain ? 'whole chain completed' : 'B after A';
  return (
    <section>
      <h4>Run {run.id}: version {run.version}, batch {run.batch}, {String(run.createdAt).slice(0, 10)}</h4>
      <p>Patients with {chain ? 'step 1' : 'A'}: {result.patientsWithA}.{' '}
        {result.share === null ? `Share with ${found} is hidden.`
          : `${found}: ${percent(result.share)} (95% interval ${percent(result.interval.low)} to ${percent(result.interval.high)}).`}</p>
      {result.funnel && (
        <Funnel funnel={result.funnel} gaps={result.gaps} absent={result.definition.absent} steps={[result.definition.a, ...(result.definition.via ?? []), result.definition.b]} />
      )}
      <div className="scroll"><table>
        <thead><tr><th>Outcome</th><th className="num">Patients</th></tr></thead>
        <tbody>{Object.entries(result.counts).map(([state, n]) => (
          <tr key={state}><td>{(chain && CHAIN_WORDS[state]) || state}</td><td className="num">{n}</td></tr>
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
          runs.length ? (
            <>
              <CompareRuns runs={runs} />
              {runs.map((run) => (
                <div key={run.id}><RunResult run={run} /><StepPatients pattern={pattern} run={run} /></div>
              ))}
            </>
          ) : <p>No runs yet.</p>
        )}</Load>
      )}
    </>
  );
}
