// The model-made patient journey (plan section 24): make it, follow it, open the records behind it.
import { useCallback, useEffect, useState } from 'react';
import { call } from './api.js';
import { Source } from './AiSummary.jsx';
import JourneyChat from './JourneyChat.jsx';
import Connections from './JourneyLinks.jsx';
import DecisionsAndLabs from './JourneyLabs.jsx';
import { count, codeText } from './words.js';

const journeyPath = (batch, patient) => `/api/batches/${batch}/patients/${encodeURIComponent(patient)}/journey`;
export const SECTION_TITLES = { frame: 'Case frame', diagnoses: 'Diagnoses', medicines: 'Medicines', labs: 'Important labs', decisions: 'Key decisions' };

export function MakePanel({ check, saved, busy, onMake }) {
  if (!check.events) return <p className="quiet">This patient has no coded events.</p>;
  if (!check.ready) return <p className="quiet">AI is off or not set up. An admin can change this under AI settings.</p>;
  return (
    <section>
      <p>Making a journey sends {count(check.events, 'events')} of this synthetic patient to {check.model}, in
        {' '}{check.calls} calls ({count(check.characters, 'characters')} each): class, kind, name, value, flag and days
        from the first record. No patient id, name, birth date or calendar date is sent.</p>
      {check.leftOut > 0 && <p className="warn">{count(check.leftOut, 'events')} will be left out: older and undated first.</p>}
      <button type="button" disabled={busy} onClick={() => onMake()}>{saved ? 'Confirm and rebuild' : 'Confirm and send'}</button>
    </section>
  );
}

// The cited events of one item; each opens its stored records.
export function Cited({ refs, journey, batch, patient }) {
  const byRef = new Map(journey.events.map((e) => [e.ref, e]));
  return (
    <ul>{[...new Set(refs)].filter((r) => byRef.has(r)).map((ref) => (
      <Source key={ref} batch={batch} patient={patient} source={byRef.get(ref)} />
    ))}</ul>
  );
}

export const nameOf = (event) => (event ? event.meaning ?? codeText(event) : 'unknown');

export function Frame({ journey, ...where }) {
  const { frame, diagnoses } = journey.sections;
  const byRef = new Map(journey.events.map((e) => [e.ref, e]));
  const list = (items) => <ul>{items.map((s, i) => <li key={i}>{s.text}<Cited refs={s.refs} journey={journey} {...where} /></li>)}</ul>;
  return (
    <>
      {frame && (
        <section>
          <h3>{SECTION_TITLES.frame}</h3>
          <h4>Problems that matter</h4>{list(frame.problems)}
          <h4>Phases, in order</h4><ol>{frame.phases.map((s, i) => <li key={i}>{s.text}<Cited refs={s.refs} journey={journey} {...where} /></li>)}</ol>
          {frame.noise.length > 0 && <details><summary>Left out as noise ({frame.noise.length})</summary>{list(frame.noise)}</details>}
        </section>
      )}
      {diagnoses && (
        <section>
          <h3>{SECTION_TITLES.diagnoses}</h3>
          <ul>{diagnoses.diagnoses.map((d) => (
            <li key={d.ref}><strong>{nameOf(byRef.get(d.ref))}</strong> <small>{d.state}</small> {d.text}
              <Cited refs={[d.ref, ...d.refs]} journey={journey} {...where} /></li>
          ))}</ul>
        </section>
      )}
    </>
  );
}

export default function JourneyStory({ batch, patient }) {
  const path = journeyPath(batch, patient);
  const [data, setData] = useState();
  const [job, setJob] = useState();
  const [error, setError] = useState();
  const [missing, setMissing] = useState([]);
  const fail = useCallback((failure) => { setJob(undefined); setError(failure.message); }, []);
  const load = useCallback(() => call(path).then(setData, fail), [path, fail]);
  useEffect(() => { load(); }, [load]);
  const make = (only) => {
    setError(undefined);
    if (!only) setMissing([]);
    setJob({ only });
    call(path, { confirm: true, ...(only && { only }) }).then((r) => setJob({ id: r.job, only }), fail);
  };
  // Asks about the job once a second.
  useEffect(() => {
    if (!job?.id) return undefined;
    const timer = window.setTimeout(() => call(`/api/jobs/${job.id}`).then((next) => {
      if (next.state === 'queued' || next.state === 'running') return setJob({ ...job, done: next.progress, total: next.total });
      // Retrying one section leaves the other failed ones listed.
      if (next.result) setMissing((m) => [...m.filter((name) => job.only && name !== job.only), ...next.result.failed]);
      if (!next.result?.ok) setError(next.result?.error ?? 'The request did not finish. Nothing was changed');
      setJob(undefined);
      return load();
    }, fail), 1000);
    return () => window.clearTimeout(timer);
  }, [job, load, fail]);
  const remove = () => {
    if (window.confirm('Delete this saved journey?')) call(path, undefined, 'DELETE').then(load, fail);
  };

  if (!data) return error ? <p className="warn" role="alert">{error}</p> : <p className="quiet">Loading…</p>;
  const { journey, check } = data;
  const where = { batch, patient };
  return (
    <>
      <h2>Patient journey</h2>
      {job ? (
        <p role="status">Making the journey: {job.done ?? 0} of {job.total ?? check.calls} sections.{' '}
          {job.id && <button type="button" onClick={() => call(`/api/jobs/${job.id}/cancel`, {}).catch(fail)}>Cancel</button>}</p>
      ) : <MakePanel check={check} saved={!!journey} busy={false} onMake={make} />}
      {error && <p className="warn" role="alert">{error}</p>}
      {missing.map((name) => (
        <p key={name} className="warn">{SECTION_TITLES[name]} could not be made.{' '}
          <button type="button" disabled={!!job} onClick={() => make(name)}>Try this section again</button></p>
      ))}
      {journey && (
        <>
          <p className="quiet">Written by {journey.model}, unverified. Open the records and check. It is saved for you
            only and never exported. <button type="button" className="link" onClick={remove}>Delete</button></p>
          {journey.stale && <p className="warn" role="alert">Out of date: the records changed since it was made.</p>}
          {journey.leftOut > 0 && <p className="warn">{count(journey.leftOut, 'events')} were not sent.</p>}
          <Frame journey={journey} {...where} />
          <Connections journey={journey} {...where} />
          <DecisionsAndLabs journey={journey} {...where} />
          {!journey.stale && check.ready && <JourneyChat path={`${path}/chat`} {...where} />}
        </>
      )}
    </>
  );
}
