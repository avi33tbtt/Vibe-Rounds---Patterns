import { useEffect, useState } from 'react';
import { call } from './api.js';
import { stepText } from './words.js';

const PAGE = 200;

// The patients of one group, each linking to their page, with the outcome the run's rule gives them.
export function StepList({ batch, steps, groups }) {
  const [at, setAt] = useState(groups.length - 1);
  const [shown, setShown] = useState(PAGE);
  const name = (i) => (i === groups.length - 1
    ? 'Completed every step' : `Stopped at step ${i + 1}: ${stepText(steps[i])}`);
  return (
    <>
      <label>Patients who{' '}
        <select value={at} onChange={(e) => { setAt(Number(e.target.value)); setShown(PAGE); }}>
          {groups.map((ids, i) => <option key={i} value={i}>{name(i)} ({ids.length} patients)</option>)}
        </select>
      </label>
      {groups[at].length ? (
        <ul>{groups[at].slice(0, shown).map(([id, outcome]) => (
          <li key={id}>
            <a href={`#/${batch}/patients/${encodeURIComponent(id)}`}>{id}</a>
            {at < groups.length - 1 && <small> {outcome}</small>}
          </li>
        ))}</ul>
      ) : <p>No patients in this group.</p>}
      {groups[at].length > shown && (
        <button type="button" onClick={() => setShown(shown + PAGE)}>Show {PAGE} more</button>
      )}
      <p className="quiet">
        Stopped means the next step is not counted: it may be unrecorded, too soon to say, undated, out of order or
        ruled out by an element that had to be absent. For your own view only; do not pass ids on.
      </p>
    </>
  );
}

// Asks for one run's patients only when the owner wants them; each request is audited (ND-7).
export default function StepPatients({ pattern, run }) {
  const [id, setId] = useState();
  const [job, setJob] = useState();
  const [asked, setAsked] = useState(false);
  const [error, setError] = useState('');
  const fail = (failure) => setError(failure.message);
  const over = error || ['done', 'failed', 'cancelled'].includes(job?.state);
  const start = () => {
    setError('');
    setId(undefined);
    setJob(undefined);
    setAsked(true);
    call(`/api/patterns/${pattern}/runs/${run.id}/patients`, {}).then((r) => setId(r.job), fail);
  };
  useEffect(() => {
    if (!id || over) return undefined;
    const timer = window.setTimeout(() => call(`/api/jobs/${id}`).then(setJob, fail), 1000);
    return () => window.clearTimeout(timer);
  }, [id, job, over]);
  const { definition } = run.result;
  return (
    <>
      <p>
        <button type="button" onClick={start} disabled={asked && !over}>List patients at each step</button>
        {asked && !over && <span role="status"> Listing…</span>}
      </p>
      {error && <p className="warn" role="alert">{error}</p>}
      {(job?.state === 'failed' || job?.state === 'cancelled') && <p className="warn" role="alert">No list was made. Try again.</p>}
      {job?.state === 'done' && (
        <StepList batch={run.batch} groups={job.result.groups}
          steps={[definition.a, ...(definition.via ?? []), definition.b]} />
      )}
    </>
  );
}
