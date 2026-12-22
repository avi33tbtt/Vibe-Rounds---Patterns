import { useEffect, useState } from 'react';
import { call } from './api.js';
import { codeText } from './words.js';

const name = (e) => `${e.meaning ?? 'No name loaded'} (${codeText(e)})`;

// A discovered chain as a definition the form can hold. Nothing is saved until the person saves it.
export function draftOf(chain, windowDays) {
  const [a, ...rest] = chain.steps.map(({ system, code }) => ({ system, code }));
  return { a, via: rest.slice(0, -1), b: rest.at(-1), windowDays, minFollowUpDays: 90 };
}

export function ChainList({ result, onOpen }) {
  const { chains, windowDays, limits } = result;
  return (
    <>
      {chains.length ? (
        <div className="scroll"><table>
          <thead><tr><th>Steps, in order</th><th className="num">Patients who completed it</th>{onOpen && <th />}</tr></thead>
          <tbody>{chains.map((chain, i) => (
            <tr key={i}>
              <td>{chain.steps.map(name).join(' then ')}</td><td className="num">{chain.patients ?? 'hidden'}</td>
              {onOpen && <td><button type="button" onClick={() => onOpen(draftOf(chain, windowDays))}
                aria-label={`Open ${chain.steps.map(name).join(' then ')} in the form`}>Open in the form</button></td>}
            </tr>
          ))}</tbody>
        </table></div>
      ) : <p>No chain was completed by 5 or more patients.</p>}
      <ul className="quiet">{limits?.map((limit) => <li key={limit}>{limit}</li>)}</ul>
    </>
  );
}

export default function Discover({ batch, onOpen }) {
  const [days, setDays] = useState('90');
  const [asked, setAsked] = useState();
  const [job, setJob] = useState();
  const [error, setError] = useState('');
  const running = asked && !error && !['done', 'failed', 'cancelled'].includes(job?.state);
  const start = (event) => {
    event.preventDefault();
    setAsked({});
    setJob(undefined);
    setError('');
    call('/api/pattern-discover', { batch, windowDays: Number(days) })
      .then((r) => setAsked({ id: r.job }), (failure) => setError(failure.message));
  };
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
      <form onSubmit={start}>
        <label>Each step within (days)
          <input type="number" min="1" max="36500" value={days} onChange={(e) => setDays(e.target.value)} required /></label>{' '}
        <button disabled={running}>Find frequent chains</button>{' '}
        {running && asked.id && (
          <button type="button" onClick={() => call(`/api/jobs/${asked.id}/cancel`, {}).catch(() => {})}>Cancel</button>
        )}
      </form>
      {running && <p role="status">Looking{job?.total ? `: part ${job.progress} of ${job.total}` : ''}…</p>}
      {error && <p className="warn" role="alert">{error}</p>}
      {(job?.state === 'failed' || job?.state === 'cancelled') && <p className="warn" role="alert">No list was made. Try again.</p>}
      {job?.state === 'done' && <ChainList result={job.result} onOpen={onOpen} />}
    </section>
  );
}
