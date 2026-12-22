import { useState } from 'react';
import { call } from './api.js';
import { Load } from './Load.jsx';
import { Delete } from './Patterns.jsx';
import Assessment from './Assessment.jsx';
import Review, { ReviewList } from './Review.jsx';
import { windowText, patternSteps } from './words.js';

const day = (at) => String(at).slice(0, 10);
const percent = (x) => `${(x * 100).toFixed(1)}%`;

// Every run of one version, one row each, so results from different batches can be read together.
// No run replaces another and nothing is combined or judged (ND-18, ND-35).
export function Replication({ runs }) {
  if (new Set(runs.map((run) => run.batch)).size < 2) {
    return <p className="quiet">Run this version on another batch to compare results.</p>;
  }
  return (
    <>
      <h4>Across batches</h4>
      <div className="scroll"><table>
        <thead><tr>
          <th>Batch</th><th>Run</th><th>Role</th><th className="num">Patients with A</th>
          <th className="num">B after A</th><th className="num">Share (95% interval)</th>
        </tr></thead>
        <tbody>{runs.toSorted((x, y) => Number(x.batch) - Number(y.batch) || Number(x.id) - Number(y.id)).map((run) => {
          const { patientsWithA, counts, share, interval } = run.result;
          return (
            <tr key={run.id}>
              <td>{run.batch}</td><td>{run.id}, {day(run.createdAt)}</td>
              <td>{run.discovery ? 'Found here: not a test' : 'Not the discovery batch'}</td>
              <td className="num">{patientsWithA}</td><td className="num">{counts['B after A']}</td>
              <td className="num">{share === null ? 'hidden'
                : `${percent(share)} (${percent(interval.low)} to ${percent(interval.high)})`}</td>
            </tr>
          );
        })}</tbody>
      </table></div>
      <p className="quiet">Crude shares, not adjusted. Batches may hold the same patients; the app does not check.</p>
    </>
  );
}

// One pattern: each version with its derived label (ND-12) and every stored run, newest first.
export function RegistryEntry({ pattern, history, canReview, onSaved, onDelete }) {
  const [open, setOpen] = useState();
  const [asking, setAsking] = useState();
  return (
    <section>
      <h2>{pattern.name}</h2>
      <p className="quiet">Pattern {pattern.id}, made by {pattern.owner}.</p>
      {pattern.mine && <Delete name={pattern.name} onDelete={onDelete} />}
      {pattern.versions.map((v) => {
        const label = history.labels.find((l) => l.version === v.version)?.label;
        const runs = history.runs.filter((r) => r.version === v.version);
        return (
          <div key={v.version}>
            <h3>Version {v.version}: <span className={label === 'revalidation required' ? 'warn' : undefined}>{label}</span></h3>
            <p>
              {patternSteps(v.definition).join(' then ')}, each step within{' '}
              {windowText(v.definition)} days.
              Follow-up needed: {v.definition.minFollowUpDays} days. <small>Fingerprint {v.hash.slice(0, 12)}</small>
            </p>
            {runs.length > 0 && <Replication runs={runs} />}
            {runs.length ? (
              <ul>{runs.map((run) => (
                <li key={run.id}>
                  Run {run.id}: batch {run.batch}, {day(run.createdAt)}{' '}
                  {run.discovery && <span className="warn">Found in this batch: not a test.</span>}{' '}
                  {canReview && (
                    <button type="button" aria-expanded={open === run.id} onClick={() => setOpen(open === run.id ? undefined : run.id)}>
                      {open === run.id ? 'Close' : 'Review'}
                    </button>
                  )}
                  {' '}
                  <button type="button" aria-expanded={asking === run.id} onClick={() => setAsking(asking === run.id ? undefined : run.id)}>
                    {asking === run.id ? 'Close AI' : 'AI assessment'}
                  </button>
                  {asking === run.id && <Assessment pattern={pattern.id} run={run.id} />}
                  {open === run.id && <Review pattern={pattern.id} run={run} onSaved={() => { setOpen(undefined); onSaved(); }} />}
                </li>
              ))}</ul>
            ) : <p className="quiet">No runs yet.</p>}
            <ReviewList reviews={history.reviews.filter((r) => r.version === v.version)} />
          </div>
        );
      })}
    </section>
  );
}

// The number in the address makes the history load again after a decision.
function Entry({ pattern, canReview, onDelete }) {
  const [saved, setSaved] = useState(0);
  return (
    <Load path={`/api/patterns/${pattern.id}/reviews?saved=${saved}`}>{(history) => (
      <RegistryEntry pattern={pattern} history={history} canReview={canReview} onSaved={() => setSaved((n) => n + 1)} onDelete={onDelete} />
    )}</Load>
  );
}

// The number in the address makes the list load again after a delete.
export default function Registry() {
  const [deleted, setDeleted] = useState(0);
  const [error, setError] = useState();
  const remove = (id) => {
    setError(undefined);
    call(`/api/patterns/${id}/delete`, {}).then(() => setDeleted((n) => n + 1), (e) => setError(e.message));
  };
  return (
    <>
      {error && <p className="warn" role="alert">{error}</p>}
      <Load path={`/api/registry?deleted=${deleted}`}>{({ canReview, patterns }) => (
        patterns.length
          ? patterns.map((pattern) => (
            <Entry key={pattern.id} pattern={pattern} canReview={canReview} onDelete={() => remove(pattern.id)} />
          ))
          : <p>No patterns yet.</p>
      )}</Load>
    </>
  );
}
