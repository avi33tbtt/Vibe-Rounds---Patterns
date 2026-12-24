// Two patients' records on two tracks, matched steps joined (row P30.5b). No model: alignment by order only.
import { useState } from 'react';
import { call } from './api.js';
import { KINDS } from './method-job.jsx';

const Step = ({ step, shared }) => (step ? (
  <div style={{ border: `1px solid ${shared.length ? 'var(--accent)' : 'var(--line)'}`, borderRadius: 6, padding: '.3rem .5rem' }}>
    <small className="quiet">{step.day}</small><br />
    {step.names.map((name, i) => <span key={name + i}>{i > 0 && ', '}{shared.includes(name) ? <strong>{name}</strong> : name}</span>)}
  </div>
) : <div />);

export function AlignedTracks({ batch, patient, others }) {
  const [other, setOther] = useState(others[0] ?? '');
  const [timeKind, setTimeKind] = useState('onset');
  const [result, setResult] = useState();
  const [error, setError] = useState('');
  if (!others.length) return null;
  const compare = () => {
    setError('');
    setResult(undefined);
    call(`/api/batches/${batch}/patients/${encodeURIComponent(patient)}/alignment?${new window.URLSearchParams({ other, timeKind })}`)
      .then(setResult, (failure) => setError(failure.message));
  };
  return (
    <section>
      <h3>Two journeys side by side</h3>
      <p className="filters">
        <label>Compare with{' '}<select value={other} onChange={(e) => { setOther(e.target.value); setResult(undefined); }}>
          {others.map((id) => <option key={id}>{id}</option>)}
        </select></label>
        <label>Kind of date{' '}<select value={timeKind} onChange={(e) => { setTimeKind(e.target.value); setResult(undefined); }}>
          {Object.entries(KINDS).map(([id, text]) => <option key={id} value={id}>{text}</option>)}
        </select></label>
        <button type="button" className="primary" onClick={compare}>Compare journeys</button>
      </p>
      {error && <p className="warn" role="alert">{error}</p>}
      {result && (result.distance === null ? <p>Neither has a dated record of this kind.</p> : (
        <>
          <p>Distance {result.distance.toFixed(2)} (0 is the same order of records, 1 is nothing in common). Matched
            records are bold and joined. Order only: time between steps is not compared, and alike is not the same outcome.
            {result.leftOut > 0 && ` ${result.leftOut} records have no day of this kind and are left out.`}</p>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 2rem 1fr', rowGap: '.4rem', alignItems: 'center' }}>
            <strong>{result.patient}</strong><span /><strong>{result.other}</strong>
            {result.rows.map((row, i) => [
              <Step key={`a${i}`} step={row.a} shared={row.shared} />,
              <div key={`j${i}`} aria-hidden="true"
                style={row.shared.length ? { borderTop: '3px solid var(--accent)' } : undefined} />,
              <Step key={`b${i}`} step={row.b} shared={row.shared} />,
            ])}
          </div>
        </>
      ))}
    </section>
  );
}
