// "Checks to look at" for one patient (plan section 26, ND-63), worked out by the app with no model.
import { useEffect, useState } from 'react';
import { call } from './api.js';
import { Source } from './AiSummary.jsx';

export function CheckList({ checks, batch, patient }) {
  if (!checks.length) return <p>No check matched. That is not proof the record is complete or correct.</p>;
  return [...Map.groupBy(checks, (c) => c.group)].map(([group, items]) => (
    <section key={group}>
      <h3>{group}</h3>
      <ul>{items.map((c, i) => (
        <li key={i}><strong>To check:</strong> {c.meaning ?? c.code}. {c.rule}.{' '}
          <small>Could be: {c.explain}.</small>
          <ul>{c.records.map((r, j) => (
            <li key={j}>{r.value !== null && <small>{r.value} {r.unit ?? ''}</small>}
              <ul><Source batch={batch} patient={patient}
                source={{ ref: j + 1, system: c.system, code: c.code, meaning: c.meaning, date: r.date }} /></ul></li>
          ))}</ul>
        </li>
      ))}</ul>
    </section>
  ));
}

export default function JourneyChecks({ batch, patient }) {
  const [job, setJob] = useState({});
  const [checks, setChecks] = useState();
  const [error, setError] = useState();
  const fail = (failure) => setError(failure.message);
  useEffect(() => {
    call(`/api/batches/${batch}/patients/${encodeURIComponent(patient)}/checks`, {}).then((r) => setJob({ id: r.job }), fail);
  }, [batch, patient]);
  useEffect(() => {
    if (!job.id || checks) return undefined;
    const timer = window.setTimeout(() => call(`/api/jobs/${job.id}`).then((next) => {
      if (next.state === 'queued' || next.state === 'running') return setJob({ id: job.id });
      if (next.state !== 'done') return fail(new Error('The checks did not finish'));
      return setChecks(next.result.checks);
    }, fail), 1000);
    return () => window.clearTimeout(timer);
  }, [job, checks]);
  return (
    <>
      <h2>Checks to look at</h2>
      <p className="quiet">Made by simple demo rules, not clinically reviewed. None is an error or advice. A missing
        record is not a missed action.</p>
      {error && <p className="warn" role="alert">{error}</p>}
      {!checks && !error && <p role="status">Checking…</p>}
      {checks && <CheckList checks={checks} batch={batch} patient={patient} />}
    </>
  );
}
