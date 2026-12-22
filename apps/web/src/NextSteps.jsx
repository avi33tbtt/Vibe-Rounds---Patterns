import { useEffect, useRef, useState } from 'react';
import { call } from './api.js';
import { codeText } from './words.js';

const percent = (x) => (x === null ? 'hidden' : `${(x * 100).toFixed(1)}%`);

// The elements recorded next, beside their base rate. Hidden counts stay hidden (ND-2).
export function NextList({ result, onAdd }) {
  const { completed, elements, limits } = result;
  return (
    <>
      <p>Patients who complete these steps, before saving: <strong>{completed}</strong></p>
      {elements.length ? (
        <div className="scroll"><table>
          <thead><tr>
            <th>Recorded next</th><th className="num">Patients</th><th className="num">Of those who completed</th>
            <th className="num">Base rate</th><th />
          </tr></thead>
          <tbody>{elements.map((e) => (
            <tr key={`${e.system}|${e.code}`}>
              <td>{e.meaning ?? 'No name loaded'} ({codeText(e)})</td>
              <td className="num">{e.patients ?? 'hidden'}</td><td className="num">{percent(e.share)}</td>
              <td className="num">{percent(e.baseRate)}</td>
              <td>{onAdd && (
                <button type="button" onClick={() => onAdd(e)} aria-label={`Add ${e.meaning ?? codeText(e)} as a step`}>
                  Add as a step</button>
              )}</td>
            </tr>
          ))}</tbody>
        </table></div>
      ) : <p>{completed === '<5' ? 'Too few patients to list what comes next.' : 'No next element is recorded for 5 or more of them.'}</p>}
      <ul className="quiet">{limits?.map((limit) => <li key={limit}>{limit}</li>)}</ul>
    </>
  );
}

// Counts what comes after the steps now in the form. stamp changes with every edit of the steps, so an older
// answer is never shown beside newer steps. auto is the stamp made by adding a step, which counts again at once.
export default function WhatNext({ batch, stamp, auto, read, onAdd }) {
  const [asked, setAsked] = useState({});
  const [job, setJob] = useState();
  const [error, setError] = useState('');
  const latest = useRef(stamp);
  const started = useRef();
  latest.current = stamp;
  const current = asked.stamp === stamp;
  const running = current && !error && (!job || job.state === 'queued' || job.state === 'running');
  const cancel = (id) => call(`/api/jobs/${id}/cancel`, {}).catch(() => {}); // it may be over already
  const start = () => {
    const at = stamp;
    setAsked({ stamp: at });
    setJob(undefined);
    setError('');
    call('/api/pattern-next', { definition: read(), batch }).then(
      (r) => (latest.current === at ? setAsked({ stamp: at, id: r.job }) : cancel(r.job)),
      (failure) => latest.current === at && setError(failure.message));
  };
  useEffect(() => {
    if (auto !== stamp || started.current === stamp) return;
    started.current = stamp;
    start();
  }, [auto, stamp]);
  // Steps edited while counting: the old job is no longer wanted.
  useEffect(() => {
    if (!current && asked.id && job?.state !== 'done') cancel(asked.id);
  }, [stamp]);
  // Asks about the job once a second until it ends.
  useEffect(() => {
    if (!running || !asked.id) return undefined;
    let live = true;
    const timer = window.setTimeout(() => call(`/api/jobs/${asked.id}`).then(
      (next) => live && setJob(next), (failure) => live && setError(failure.message)), 1000);
    return () => { live = false; window.clearTimeout(timer); };
  }, [asked, job, running]);

  return (
    <section>
      <button type="button" onClick={start} disabled={running}>Count, and show what comes next</button>
      {running && <p role="status">Counting{job?.total ? `: part ${job.progress} of ${job.total}` : ''}…</p>}
      {current && error && <p className="warn" role="alert">{error}</p>}
      {current && job?.state === 'failed' && <p className="warn" role="alert">The count failed. Count again to retry.</p>}
      {current && job?.state === 'cancelled' && <p>The count was cancelled.</p>}
      {current && job?.state === 'done' && <NextList result={job.result} onAdd={onAdd && ((e) => onAdd(e, job.result))} />}
    </section>
  );
}
