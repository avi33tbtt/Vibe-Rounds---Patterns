import { Load } from './Load.jsx';
import { codeText } from './words.js';

const day = (at) => String(at).slice(0, 10);

// One pattern: each version with its derived label (ND-12) and every stored run, newest first.
export function RegistryEntry({ pattern, history }) {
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
              <ul>{runs.map((run) => <li key={run.id}>Run {run.id}: batch {run.batch}, {day(run.createdAt)}</li>)}</ul>
            ) : <p className="quiet">No runs yet.</p>}
          </div>
        );
      })}
    </section>
  );
}

export default function Registry() {
  return (
    <Load path="/api/registry">{({ patterns }) => (
      patterns.length ? patterns.map((pattern) => (
        <Load key={pattern.id} path={`/api/patterns/${pattern.id}/reviews`}>
          {(history) => <RegistryEntry pattern={pattern} history={history} />}
        </Load>
      )) : <p>No patterns yet.</p>
    )}</Load>
  );
}
