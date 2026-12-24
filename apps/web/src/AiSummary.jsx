import { useEffect, useState } from 'react';
import { call } from './api.js';
import { Load } from './Load.jsx';
import { codeText, count } from './words.js';

const patientPath = (batch, patient) => `/api/batches/${batch}/patients/${encodeURIComponent(patient)}`;
const when = (date) => date ?? 'date unknown';

// What goes to the model, said before anything is sent (ND-58, R10).
export function SendPanel({ check, onSend, sending }) {
  if (!check.events) return <p className="quiet">This patient has no coded events to summarise.</p>;
  if (!check.ready) return <p className="quiet">AI is off or not set up. An admin can change this under AI settings.</p>;
  return (
    <>
      <p>This sends {count(check.events, 'events')} of this synthetic patient to {check.model}
        {' '}({count(check.characters, 'characters')}): class, name, value, flag and days from the first record.</p>
      <p className="quiet">No patient id, name, birth date or calendar date is sent.</p>
      {check.leftOut > 0 && <p className="warn">{count(check.leftOut, 'events')} will be left out: only the most
        recent dated events fit, so older and undated ones go first.</p>}
      <button type="button" onClick={onSend} disabled={sending}>{sending ? 'Asking…' : 'Confirm and send'}</button>
    </>
  );
}

export function Records({ records, total, date }) {
  return (
    <>
      <ul>{records.map((r, i) => (
        <li key={i}>
          {r.resourceType}, {r.timeKind} date: {when(r.start?.slice(0, 10))}{r.end && ` to ${r.end.slice(0, 10)}`}
          {r.value !== null && `, ${r.value} ${r.unit ?? ''}`}{r.status && `, ${r.status}`}
          {date && [r.start, r.end].some((t) => t?.startsWith(date)) && <strong> (cited date)</strong>}
        </li>
      ))}</ul>
      {total > records.length && <p className="quiet">Showing {records.length} of {count(total, 'records')}.</p>}
    </>
  );
}

// The stored records behind one cited event. Loaded only when opened.
export function Source({ batch, patient, source }) {
  const [open, setOpen] = useState(false);
  const query = `system=${encodeURIComponent(source.system)}&code=${encodeURIComponent(source.code)}`;
  return (
    <li>
      <button type="button" className="link" aria-expanded={open} onClick={() => setOpen(!open)}>
        [{source.ref}] {source.meaning ?? codeText(source)}, {when(source.date)}
      </button>
      {open && (
        <Load path={`${patientPath(batch, patient)}/records?${query}`}>
          {({ records, total }) => <Records records={records} total={total} date={source.date} />}
        </Load>
      )}
    </li>
  );
}

export function SummaryResult({ result, batch, patient }) {
  const sources = new Map(result.sources.map((s) => [s.ref, s]));
  const cited = (entry) => (
    <ul>{entry.refs.map((ref) => <Source key={ref} batch={batch} patient={patient} source={sources.get(ref)} />)}</ul>
  );
  return (
    <section>
      <h3>Written by a model, unverified</h3>
      <p className="quiet">From {result.model}. Each sentence cites records; that does not prove the sentence is true,
        so open them and check. It is not stored or exported, and is gone when you leave this tab.</p>
      {result.leftOut > 0 && <p className="warn">{count(result.leftOut, 'events')} were not sent.</p>}
      <h4>Summary</h4>
      <ul>{result.summary.map((s, i) => <li key={i}>{s.text}{cited(s)}</li>)}</ul>
      <h4>Timeline</h4>
      <ol>{result.timeline.map((s, i) => <li key={i}><strong>{when(s.date)}</strong> {s.text}{cited(s)}</li>)}</ol>
    </section>
  );
}

export default function AiSummary({ batch, patient }) {
  const path = `${patientPath(batch, patient)}/summary`;
  const [job, setJob] = useState();
  const [result, setResult] = useState();
  const [error, setError] = useState();
  const fail = (failure) => { setJob(undefined); setError(failure.message); };
  const send = () => {
    setResult(undefined);
    setError(undefined);
    setJob({});
    call(path, { confirm: true }).then((r) => setJob({ id: r.job, key: r.key }), fail);
  };
  // Asks about the job once a second; the text itself can be read only once.
  useEffect(() => {
    if (!job?.id) return undefined;
    const timer = window.setTimeout(() => call(`/api/jobs/${job.id}`).then((next) => {
      if (next.state === 'queued' || next.state === 'running') return setJob({ ...job });
      if (!next.result?.ok) return fail(new Error(next.result?.error ?? 'The request did not finish. Nothing was kept'));
      return call(`${path}/${job.key}`).then((read) => { setJob(undefined); setResult(read); }, fail);
    }, fail), 1000);
    return () => window.clearTimeout(timer);
  }, [job, path]);

  return (
    <>
      <h2>AI summary</h2>
      <Load path={path}>{(check) => <SendPanel check={check} onSend={send} sending={!!job} />}</Load>
      {error && <p className="warn" role="alert">{error}</p>}
      {result && <SummaryResult result={result} batch={batch} patient={patient} />}
    </>
  );
}
