import { ElementName, OpenElement } from './element-links.jsx';
import { useContext, useEffect, useState } from 'react';
import { call } from './api.js';
import { toHash } from './investigation.js';

const key = (e) => `${e.system}|${e.code}`;

// Opens a pair as an Explore investigation, at its evidence (row P19.13). Offered on the Population tab only, and
// only where the caller shows a count of 5 or more (ND-2).
export function PairLink({ from, to, text = 'Investigate' }) {
  if (!useContext(OpenElement) || !from.code || !to.code || key(from) === key(to)) return null;
  const batch = window.location.hash.split('/')[1];
  return <a href={toHash(batch, { element: key(from), linked: key(to), lens: 'evidence', mode: 'signal' })}>{text}</a>;
}

export function PairCounts({ pairs }) {
  if (!pairs.length) return <p>No pairs found. Items without a loaded name are not paired.</p>;
  return (
    <div className="scroll"><table>
      <thead><tr>
        <th>Diagnosis</th><th>Treatment</th><th className="num">Patients: followed by</th>
        <th className="num">Patients: started before</th><th>Explore</th>
      </tr></thead>
      <tbody>{pairs.map((p) => (
        <tr key={`${p.diagnosis.system}|${p.diagnosis.code} ${p.treatment.system}|${p.treatment.code}`}>
          <td><ElementName element={p.diagnosis} /></td><td><ElementName element={p.treatment} /></td>
          <td className="num">{p.followedBy}</td><td className="num">{p.startedBefore}</td>
          <td>{(p.followedBy >= 5 || p.startedBefore >= 5) && <PairLink from={p.diagnosis} to={p.treatment} />}</td>
        </tr>
      ))}</tbody>
    </table></div>
  );
}

export default function PopulationPairs({ batch, filter }) {
  const [id, setId] = useState();
  const [job, setJob] = useState();
  const [error, setError] = useState('');
  const running = !error && !!id && (!job || job.state === 'queued' || job.state === 'running');
  const fail = (failure) => setError(failure.message);
  const start = () => {
    setError('');
    setJob(undefined);
    setId(undefined);
    call(`/api/batches/${batch}/population/treatment-pairs`, { filter }).then((r) => setId(r.job), fail);
  };
  // Asks about the job once a second until it ends.
  useEffect(() => {
    if (!running) return undefined;
    const timer = window.setTimeout(() => call(`/api/jobs/${id}`).then(setJob, fail), 1000);
    return () => window.clearTimeout(timer);
  }, [id, job, running]);

  return (
    <>
      <h2>Treatment pairs</h2>
      <p className="quiet">Order of dates only, not cause. Fewer than 5 patients is shown as &lt;5. “Investigate” opens
        the pair in Explore, which counts the whole batch by its own rules, so its numbers can differ.</p>
      {running ? (
        <p role="status">
          Counting{job?.total ? `: part ${job.progress} of ${job.total}` : ''}.{' '}
          <button type="button" onClick={() => call(`/api/jobs/${id}/cancel`, {}).catch(fail)}>Cancel</button>
        </p>
      ) : <p><button type="button" onClick={start}>Count treatment pairs</button></p>}
      {error && <p className="warn" role="alert">{error}. Count again to retry.</p>}
      {job?.state === 'done' && <PairCounts pairs={job.result.pairs} />}
      {job?.state === 'failed' && <p className="warn" role="alert">The count failed. Count again to retry.</p>}
      {job?.state === 'cancelled' && <p>The count was cancelled.</p>}
    </>
  );
}
