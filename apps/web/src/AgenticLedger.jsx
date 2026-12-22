// The discovery ledger on the Agentic tab (row P17.11, ND-47): each saved discovery with its evidence, checks and
// limits, ways to open it in the tabs, and the status a person gives it.
import { useState } from 'react';
import { call } from './api.js';
import { ElementLinks } from './element-links.jsx';
import { Load } from './Load.jsx';
import { codeText, count } from './words.js';

const STATUSES = ['candidate', 'needs review', 'rejected', 'validated'];
const label = (e) => `${e.name ?? 'No name loaded'} (${codeText(e)})`;
const percent = (x) => (typeof x === 'number' ? `${Math.round(x * 100)}%` : 'hidden');
const patients = (n) => (typeof n === 'number' ? count(n, 'patients') : `${n ?? 'hidden'} patients`);
// The elements a saved analysis was asked about.
const asked = (p) => [p?.element, ...(p?.include ?? []), ...(p?.exclude ?? [])].filter(Boolean);

// The masked figures the model saw, group by group.
export function Evidence({ result }) {
  return (result?.runs ?? []).map((run, i) => (
    <div key={i}>
      <p>Group {i + 1}: {run.withheld ? `withheld, ${run.withheld.toLowerCase()}.` : patients(run.patients)}</p>
      <ul>{(run.steps ?? []).flatMap((s) => [
        ...[...(s.recordedWith ?? []), ...(s.treatments ?? [])].slice(0, 10).map((e) => (
          <li key={`${s.operation}w${e.system}${e.code}`}>{label(e)}: {patients(e.patients)}, {percent(e.share)} of the
            group, {percent(e.baseRate)} of everyone</li>)),
        ...(s.chains ?? []).slice(0, 10).map((c, n) => (
          <li key={`c${n}`}>{c.steps.map(label).join(' then ')}: {patients(c.patients)}, within {s.windowDays} days a step</li>)),
        ...(s.tests ?? []).slice(0, 10).map((t) => (
          <li key={`t${t.system}${t.code}`}>{label(t)}: {patients(t.patients)}</li>)),
      ])}</ul>
    </div>
  ));
}

// Saves a chain of a sequences result as a draft pattern that remembers this batch (ND-35).
function DraftChain({ batch, chain, windowDays }) {
  const [said, setSaid] = useState('');
  const sides = chain.steps.map(({ system, code }) => ({ system, code }));
  const save = () => call('/api/patterns', {
    name: chain.steps.map((s) => s.name ?? s.code).join(' then ').slice(0, 120), foundIn: batch,
    definition: { a: sides[0], via: sides.slice(1, -1), b: sides.at(-1), windowDays },
  }).then(() => setSaid('Saved as a draft. See Patterns. Run it on another batch to test it.'), (f) => setSaid(f.message));
  return (
    <p><button type="button" onClick={save}>Save draft pattern: {chain.steps.map(label).join(' then ')}</button>
      {said && <span role="status"> {said}</span>}</p>
  );
}

export function Discovery({ batch, found, onStatus, onFollow }) {
  const [status, setStatus] = useState(found.status);
  const [other, setOther] = useState({ run: '', number: '' });
  const chains = (found.result?.runs ?? []).flatMap((r) => r.steps ?? []).filter((s) => s.operation === 'sequences')
    .flatMap((s) => s.chains.filter((c) => c.steps.length > 1).map((c) => ({ ...c, windowDays: s.windowDays })));
  const submit = (event) => {
    event.preventDefault();
    onStatus(found, { status, ...(status === 'validated' && { other }) });
  };
  return (
    <li className="card">
      <h3>{found.question}</h3>
      <p><strong>{found.status}</strong> · run {found.run}, step {found.fromStep}: {found.operation}</p>
      <p className="quiet">Model’s question and note, unverified: {found.note}</p>
      {asked(found.parameters).length > 0 && <p>Asked about: {asked(found.parameters).map(codeText).join(', ')}</p>}
      <Evidence result={found.result} />
      <ul>{found.checks.map((c) => <li key={c.name}>{c.name}: <strong>{c.state}</strong>. {c.detail}</li>)}</ul>
      <details><summary>Limits and other explanations</summary><ul>{found.limits.map((l) => <li key={l}>{l}</li>)}</ul></details>
      {asked(found.parameters).map((e) => (
        <div key={`${e.system}|${e.code}`}><small>{codeText(e)}</small><ElementLinks batch={batch} element={e} similar /></div>
      ))}
      {chains.slice(0, 3).map((c, i) => <DraftChain key={i} batch={batch} chain={c} windowDays={c.windowDays} />)}
      <p><button type="button" onClick={() => onFollow(found)}>Follow up</button></p>
      <form onSubmit={submit}>
        <label>Status{' '}
          <select value={status} onChange={(e) => setStatus(e.target.value)}>
            {STATUSES.map((s) => <option key={s}>{s}</option>)}
          </select></label>{' '}
        {status === 'validated' && ['run', 'number'].map((key) => (
          <label key={key}>{key === 'run' ? 'Run on another batch' : 'Its step'}{' '}
            <input type="number" min="1" required value={other[key]} onChange={(e) => setOther({ ...other, [key]: e.target.value })} />{' '}
          </label>
        ))}
        <button>Set status</button>
      </form>
    </li>
  );
}

export function LedgerView({ batch, ledger, onStatus, onFollow }) {
  return (
    <>
      {ledger.discoveries.length ? (
        <>
          <p className="quiet">{ledger.ranking} Many looks find chance links.</p>
          <ol>{ledger.discoveries.map((found) => (
            <Discovery key={`${found.run}.${found.number}.${found.status}`} batch={batch} found={found} onStatus={onStatus} onFollow={onFollow} />
          ))}</ol>
        </>
      ) : <p>No discoveries saved yet.</p>}
      {ledger.tried.length > 0 && (
        <ul>{ledger.tried.map((t) => (
          <li key={t.run}>Run {t.run} tried {count(t.ran, 'operations')}; {count(t.deadEnds, 'dead ends')};{' '}
            {t.refused} refused.</li>
        ))}</ul>
      )}
    </>
  );
}

// made: changes when a run is started or finishes, so the list is read again.
export default function AgenticLedger({ batch, made, onFollow }) {
  const [asks, setAsks] = useState(0);
  const [error, setError] = useState('');
  const setStatus = (found, body) => {
    setError('');
    call(`/api/agent-runs/${found.run}/discoveries/${found.number}/status`, body)
      .then(() => setAsks((n) => n + 1), (failure) => setError(failure.message));
  };
  return (
    <section>
      <h2>Discoveries on this batch</h2>
      <button type="button" onClick={() => setAsks((n) => n + 1)}>Refresh</button>
      {error && <p className="warn" role="alert">{error}</p>}
      <Load path={`/api/batches/${batch}/discoveries?asks=${asks}.${made}`}>
        {(ledger) => <LedgerView batch={batch} ledger={ledger} onStatus={setStatus} onFollow={onFollow} />}
      </Load>
    </section>
  );
}
