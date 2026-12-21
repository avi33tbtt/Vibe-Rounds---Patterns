import { useState } from 'react';
import { Load } from './Load.jsx';
import Assessment from './Assessment.jsx';
import Review, { ReviewList } from './Review.jsx';
import { codeText } from './words.js';

const day = (at) => String(at).slice(0, 10);

// One pattern: each version with its derived label (ND-12) and every stored run, newest first.
export function RegistryEntry({ pattern, history, canReview, onSaved }) {
  const [open, setOpen] = useState();
  const [asking, setAsking] = useState();
  return (
    <section>
      <h2>{pattern.name}</h2>
      <p className="quiet">Pattern {pattern.id}, made by {pattern.owner}.</p>
      {pattern.versions.map((v) => {
        const label = history.labels.find((l) => l.version === v.version)?.label;
        const runs = history.runs.filter((r) => r.version === v.version);
        return (
          <div key={v.version}>
            <h3>Version {v.version}: <span className={label === 'revalidation required' ? 'warn' : undefined}>{label}</span></h3>
            <p>
              A: {codeText(v.definition.a)}. Then B: {codeText(v.definition.b)}, within {v.definition.windowDays} days.
              Follow-up needed: {v.definition.minFollowUpDays} days. <small>Fingerprint {v.hash.slice(0, 12)}</small>
            </p>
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
function Entry({ pattern, canReview }) {
  const [saved, setSaved] = useState(0);
  return (
    <Load path={`/api/patterns/${pattern.id}/reviews?saved=${saved}`}>{(history) => (
      <RegistryEntry pattern={pattern} history={history} canReview={canReview} onSaved={() => setSaved((n) => n + 1)} />
    )}</Load>
  );
}

export default function Registry() {
  return (
    <Load path="/api/registry">{({ canReview, patterns }) => (
      patterns.length
        ? patterns.map((pattern) => <Entry key={pattern.id} pattern={pattern} canReview={canReview} />)
        : <p>No patterns yet.</p>
    )}</Load>
  );
}
